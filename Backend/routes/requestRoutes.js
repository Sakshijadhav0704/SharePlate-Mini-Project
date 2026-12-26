
const express = require("express");
const mongoose = require("mongoose");

const Request = require("../models/Request");
const Donation = require("../models/Donation");
const Assignment = require("../models/Assignment");
const Notification = require("../models/Notification");

const { protect, allowRoles } = require("../middleware/auth");

const router = express.Router();

const workflowError = (status, message) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const transactionsUnavailable = (error) => {
    const message = String(error.message || "").toLowerCase();
    return [20, 303].includes(error.code) ||
        message.includes("transaction numbers are only allowed") ||
        message.includes("does not support transactions");
};

const sendWorkflowError = (res, error, fallbackMessage) => {
    if (error.code === 11000) {
        return res.status(409).json({
            message: "This donation or request has already been reserved."
        });
    }

    if (transactionsUnavailable(error)) {
        return res.status(503).json({
            message: "This operation requires MongoDB transaction support. Request processing was not completed."
        });
    }

    return res.status(error.status || 500).json({
        message: error.status ? error.message : fallbackMessage
    });
};

// NGO: VIEW AVAILABLE DONATIONS AND REQUEST FOOD
router.post("/", protect, allowRoles("ngo"), async (req, res) => {
    try {
        if (!req.user.isVerified) {
            return res.status(403).json({
                message: "Your NGO must be verified first."
            });
        }

        const { donationId, requestedQuantity } = req.body;

        if (
            !mongoose.isValidObjectId(donationId) ||
            !Number.isFinite(Number(requestedQuantity)) ||
            Number(requestedQuantity) <= 0
        ) {
            return res.status(400).json({
                message: "Please provide a valid donation ID and quantity."
            });
        }

        const session = await mongoose.startSession();
        let newRequest;

        try {
            await session.withTransaction(async () => {
                const reservationTime = new Date();
                const donation = await Donation.findOneAndUpdate(
                    {
                        _id: donationId,
                        status: "available",
                        pickupDeadline: { $gt: reservationTime },
                        quantity: Number(requestedQuantity)
                    },
                    { $set: { status: "requested" } },
                    { new: true, runValidators: true, session }
                );

                if (!donation) {
                    const currentDonation = await Donation.findById(donationId).session(session);

                    if (!currentDonation) {
                        throw workflowError(404, "Donation not found.");
                    }

                    if (currentDonation.pickupDeadline <= reservationTime) {
                        throw workflowError(409, "The pickup deadline has passed.");
                    }

                    if (currentDonation.status !== "available") {
                        throw workflowError(409, "This donation has already been requested or is no longer available.");
                    }

                    if (Number(requestedQuantity) !== currentDonation.quantity) {
                        throw workflowError(
                            400,
                            `You must request the full available quantity of ${currentDonation.quantity} ${currentDonation.unit}.`
                        );
                    }

                    throw workflowError(409, "This donation is no longer available.");
                }

                let matchScore = 0;
                if (donation.area.toLowerCase() === req.user.area.toLowerCase()) {
                    matchScore += 50;
                }
                if (Number(requestedQuantity) === donation.quantity) {
                    matchScore += 50;
                }

                newRequest = new Request({
                    donation: donation._id,
                    ngo: req.user._id,
                    requestedQuantity: Number(requestedQuantity),
                    matchScore
                });
                await newRequest.save({ session });
                await Notification.createOnce({
                    recipient: donation.donor,
                    type: "donation_requested",
                    title: "New NGO request",
                    message: `An NGO requested ${newRequest.requestedQuantity} ${donation.unit} of ${donation.foodName}.`,
                    request: newRequest._id,
                    donation: donation._id,
                    eventKey: `request:${newRequest._id}:created:donor`
                }, { session });
            });
        } finally {
            await session.endSession();
        }

        res.status(201).json({
            message: "Food request submitted successfully!",
            request: newRequest
        });

    } catch (error) {
        return sendWorkflowError(res, error, "Unable to submit the food request.");
    }
});


// NGO: VIEW OWN REQUESTS
router.get("/mine", protect, allowRoles("ngo"), async (req, res) => {
    try {
        const now = new Date();
        const requests = await Request.find({
            ngo: req.user._id
        })
            .populate("donation")
            .sort({ createdAt: -1 });

        const requestIds = requests.map(request => request._id);
        const assignments = requestIds.length
            ? await Assignment.find({
                request: { $in: requestIds }
            }).select("request deliveryStatus").lean()
            : [];

        const deliveryStatusByRequest = new Map(
            assignments.map(assignment => [
                String(assignment.request),
                assignment.deliveryStatus
            ])
        );

        res.json(requests.map(request => {
            const responseRequest = request.toObject();
            const deliveryStatus = deliveryStatusByRequest.get(String(request._id)) || null;
            const deadlinePassed = responseRequest.donation?.pickupDeadline <= now;

            if (
                responseRequest.status === "pending" &&
                deadlinePassed &&
                deliveryStatus !== "delivered"
            ) {
                responseRequest.status = "rejected";

                if (["available", "requested"].includes(responseRequest.donation.status)) {
                    responseRequest.donation.status = "expired";
                }
            }

            return {
                ...responseRequest,
                deliveryStatus
            };
        }));

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});


// DONOR: VIEW REQUESTS RECEIVED
router.get("/received", protect, allowRoles("donor"), async (req, res) => {
    try {
        const now = new Date();

        const donations = await Donation.find({
            donor: req.user._id
        }).select("_id");

        const donationIds = donations.map(d => d._id);

        const requests = await Request.find({
            donation: { $in: donationIds }
        })
            .populate("donation")
            .populate("ngo", "name email phone area")
            .sort({ createdAt: -1 });

        const requestIds = requests.map(request => request._id);
        const assignments = requestIds.length
            ? await Assignment.find({
                request: { $in: requestIds }
            }).select("request deliveryStatus").lean()
            : [];
        const deliveredRequestIds = new Set(
            assignments
                .filter(assignment => assignment.deliveryStatus === "delivered")
                .map(assignment => String(assignment.request))
        );

        res.json(requests.map(request => {
            const responseRequest = request.toObject();
            const deadlinePassed = responseRequest.donation?.pickupDeadline <= now;
            const hasDeliveredAssignment = deliveredRequestIds.has(String(request._id));

            if (
                responseRequest.status === "pending" &&
                deadlinePassed &&
                !hasDeliveredAssignment
            ) {
                responseRequest.status = "rejected";

                if (["available", "requested"].includes(responseRequest.donation.status)) {
                    responseRequest.donation.status = "expired";
                }
            }

            return responseRequest;
        }));

    } catch (error) {
        return sendWorkflowError(res, error, "Unable to load received requests.");
    }
});


// DONOR: APPROVE OR REJECT NGO REQUEST
router.put("/:requestId/decision", protect, allowRoles("donor"), async (req, res) => {
    try {
        const { decision } = req.body;

        if (!["approved", "rejected"].includes(decision)) {
            return res.status(400).json({
                message: "Decision must be approved or rejected."
            });
        }

        const session = await mongoose.startSession();
        let updatedRequest;
        let expiredRequest = false;

        try {
            await session.withTransaction(async () => {
                const decisionTime = new Date();
                const request = await Request.findById(req.params.requestId)
                    .populate("donation")
                    .session(session);

                if (!request || !request.donation) {
                    throw workflowError(404, "Request or donation not found.");
                }

                if (String(request.donation.donor) !== String(req.user._id)) {
                    throw workflowError(403, "You cannot manage this request.");
                }

                if (request.status !== "pending") {
                    throw workflowError(409, "This request has already been processed.");
                }

                const donation = request.donation;

                if (donation.pickupDeadline <= decisionTime) {
                    if (["approved", "completed"].includes(donation.status)) {
                        throw workflowError(409, "This donation has expired and cannot be changed in its current workflow state.");
                    }

                    const pendingRequests = await Request.find({
                        donation: donation._id,
                        status: "pending"
                    }).select("_id").session(session).lean();
                    const pendingIds = pendingRequests.map(item => item._id);
                    const deliveredAssignments = pendingIds.length
                        ? await Assignment.find({
                            request: { $in: pendingIds },
                            deliveryStatus: "delivered"
                        }).select("request").session(session).lean()
                        : [];

                    if (deliveredAssignments.length > 0) {
                        throw workflowError(409, "A delivered request cannot be changed by deadline cleanup.");
                    }

                    await Request.updateMany(
                        { donation: donation._id, status: "pending" },
                        { $set: { status: "rejected" } },
                        { session }
                    );

                    if (donation.status !== "expired") {
                        const expiredDonation = await Donation.findOneAndUpdate(
                            {
                                _id: donation._id,
                                status: { $in: ["available", "requested"] },
                                pickupDeadline: { $lte: decisionTime }
                            },
                            { $set: { status: "expired" } },
                            { new: true, session }
                        );

                        if (!expiredDonation) {
                            throw workflowError(409, "The donation changed while its expired requests were being closed.");
                        }
                    }

                    expiredRequest = true;
                    return;
                }

                if (donation.status !== "requested") {
                    throw workflowError(409, "This donation is no longer awaiting a decision.");
                }

                const pendingRequests = await Request.find({
                    donation: donation._id,
                    status: "pending"
                }).select("_id ngo").session(session).lean();
                const pendingIds = pendingRequests.map(item => item._id);
                const deliveredAssignments = pendingIds.length
                    ? await Assignment.find({
                        request: { $in: pendingIds },
                        deliveryStatus: "delivered"
                    }).select("request").session(session).lean()
                    : [];

                if (deliveredAssignments.length > 0) {
                    throw workflowError(409, "A delivered request cannot be changed by donor decision.");
                }

                const transitionTime = new Date();
                if (donation.pickupDeadline <= transitionTime) {
                    throw workflowError(409, "The pickup deadline has passed.");
                }

                const reservedDonation = await Donation.findOneAndUpdate(
                    {
                        _id: donation._id,
                        status: "requested",
                        pickupDeadline: { $gt: transitionTime }
                    },
                    {
                        $set: {
                            status: decision === "approved" ? "approved" : "available"
                        }
                    },
                    { new: true, runValidators: true, session }
                );

                if (!reservedDonation) {
                    throw workflowError(409, "The donation changed or expired while the decision was being processed.");
                }

                updatedRequest = await Request.findOneAndUpdate(
                    { _id: request._id, status: "pending" },
                    { $set: { status: decision } },
                    { new: true, runValidators: true, session }
                ).populate("donation").session(session);

                if (!updatedRequest) {
                    throw workflowError(409, "This request has already been processed.");
                }

                await Request.updateMany(
                    {
                        donation: donation._id,
                        status: "pending",
                        _id: { $ne: request._id }
                    },
                    { $set: { status: "rejected" } },
                    { session }
                );

                const decisionLabel = decision === "approved" ? "approved" : "rejected";
                const decisionNotification = {
                    recipient: request.ngo,
                    type: decision === "approved" ? "request_approved" : "request_rejected",
                    title: decision === "approved" ? "Request approved" : "Request rejected",
                    message: `The donor ${decisionLabel} your request for ${donation.foodName}.`,
                    request: request._id,
                    donation: donation._id,
                    eventKey: `request:${request._id}:decision:${decision}`
                };
                await Notification.createOnce(decisionNotification, { session });

                const closedRequests = pendingRequests.filter(
                    pendingRequest => String(pendingRequest._id) !== String(request._id)
                );
                for (const closedRequest of closedRequests) {
                    await Notification.createOnce({
                        recipient: closedRequest.ngo,
                        type: "request_closed",
                        title: "Request closed",
                        message: `The donor completed review for ${donation.foodName}. This pending request was closed.`,
                        request: closedRequest._id,
                        donation: donation._id,
                        eventKey: `request:${closedRequest._id}:closed-by:${request._id}`
                    }, { session });
                }
            });
        } finally {
            await session.endSession();
        }

        if (expiredRequest) {
            return res.status(409).json({
                message: "The pickup deadline has passed. Pending requests were closed and the donation expired."
            });
        }

        res.json({
            message: `Request ${decision} successfully!`,
            request: updatedRequest
        });

    } catch (error) {
        return sendWorkflowError(res, error, "Unable to process the request decision.");
    }
});


// PUT: NGO confirms food receipt
router.put("/:requestId/confirm", protect, allowRoles("ngo"), async (req, res) => {
    try {
        const session = await mongoose.startSession();
        let request;
        let volunteerId;
        let assignmentId;
        let donationFoodName;

        try {
            await session.withTransaction(async () => {
                request = await Request.findOne({
                    _id: req.params.requestId,
                    ngo: req.user._id
                }).session(session);

                if (!request) {
                    throw workflowError(404, "Request not found.");
                }

                if (request.status !== "approved") {
                    throw workflowError(400, "This request is not approved.");
                }

                const assignment = await Assignment.findOne({
                    request: request._id
                }).session(session);

                if (!assignment || assignment.deliveryStatus !== "delivered") {
                    throw workflowError(400, "Volunteer has not completed the delivery yet.");
                }
                volunteerId = assignment.volunteer;
                assignmentId = assignment._id;

                if (request.receiptConfirmed) {
                    throw workflowError(409, "Receipt has already been confirmed.");
                }

                const donation = await Donation.findOneAndUpdate(
                    { _id: request.donation, status: "approved" },
                    { $set: { status: "completed" } },
                    { new: true, session }
                );

                if (!donation) {
                    throw workflowError(409, "The donation is no longer in an approvable state.");
                }
                donationFoodName = donation.foodName;

                request.receiptConfirmed = true;
                request.status = "completed";
                await request.save({ session });
                await Notification.createOnce({
                    recipient: donation.donor,
                    type: "receipt_confirmed",
                    title: "NGO confirmed receipt",
                    message: `The NGO confirmed receipt of ${donation.foodName}. The donation is complete.`,
                    request: request._id,
                    donation: donation._id,
                    eventKey: `request:${request._id}:receipt-confirmed:donor`
                }, { session });
            });
        } finally {
            await session.endSession();
        }

        try {
            await Notification.createOnce({
                recipient: volunteerId,
                type: "receipt_confirmed",
                title: "NGO confirmed receipt",
                message: `The NGO confirmed receipt of ${donationFoodName}. Your delivery task is complete.`,
                request: request._id,
                donation: request.donation,
                assignment: assignmentId,
                eventKey: `request:${request._id}:receipt-confirmed:volunteer`
            });
        } catch (notificationError) {
            if (notificationError.code !== 11000) {
                console.error("Volunteer receipt notification persistence failed after receipt confirmation.", {
                    eventKey: `request:${request._id}:receipt-confirmed:volunteer`,
                    errorName: notificationError.name,
                    errorCode: notificationError.code
                });
            }
        }

        res.json({
            message: "Food receipt confirmed! Donation completed successfully.",
            request
        });

    } catch (error) {
        return sendWorkflowError(res, error, "Unable to confirm food receipt.");
    }
});



module.exports = router;
