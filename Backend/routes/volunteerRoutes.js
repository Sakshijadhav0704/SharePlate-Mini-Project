
const express = require("express");
const router = express.Router();

const Assignment = require("../models/Assignment");
const Request = require("../models/Request");
const Donation = require("../models/Donation");
const Notification = require("../models/Notification");

const { protect, allowRoles } = require("../middleware/auth");

const saveNotificationAfterWorkflow = async (notification, workflowName) => {
    try {
        await Notification.createOnce(notification);
    } catch (error) {
        if (error.code === 11000) return;
        console.error(`Notification persistence failed after ${workflowName}.`, {
            eventKey: notification.eventKey,
            errorName: error.name,
            errorCode: error.code
        });
    }
};

// GET: View approved requests available for pickup
router.get("/tasks", protect, allowRoles("volunteer"), async (req, res) => {
    try {
        const now = new Date();
        const assignments = await Assignment.find()
            .select("request");

        const assignedRequestIds = assignments.map(item => item.request);
        const availableDonationIds = await Donation.find({
            status: "approved",
            pickupDeadline: { $gt: now }
        }).distinct("_id");

        const tasks = await Request.find({
            status: "approved",
            donation: { $in: availableDonationIds },
            _id: { $nin: assignedRequestIds }
        })
            .populate({
                path: "donation",
                populate: {
                    path: "donor",
                    select: "name phone area"
                }
            })
            .populate("ngo", "name area");

        res.json(tasks);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});


// POST: Volunteer claims a delivery task
router.post("/tasks/:requestId/claim", protect, allowRoles("volunteer"), async (req, res) => {
    try {
        const request = await Request.findById(req.params.requestId)
            .populate("donation");

        if (!request || request.status !== "approved" || !request.donation) {
            return res.status(404).json({
                message: "Approved request not found."
            });
        }

        if (
            request.donation.status !== "approved" ||
            request.donation.pickupDeadline <= new Date()
        ) {
            return res.status(409).json({
                message: "This delivery task is expired or no longer available."
            });
        }

        const existingAssignment = await Assignment.findOne({
            request: request._id
        });

        if (existingAssignment) {
            return res.status(409).json({
                message: "This task has already been claimed."
            });
        }

        if (request.donation.pickupDeadline <= new Date()) {
            return res.status(409).json({
                message: "The pickup deadline has passed. This task can no longer be claimed."
            });
        }

        const assignment = await Assignment.create({
            request: request._id,
            volunteer: req.user._id
        });

        await saveNotificationAfterWorkflow({
            recipient: request.ngo,
            type: "volunteer_claimed",
            title: "Volunteer assigned",
            message: "A volunteer has claimed delivery of your approved request.",
            request: request._id,
            donation: request.donation._id,
            assignment: assignment._id,
            eventKey: `assignment:${assignment._id}:claimed`
        }, "volunteer claim");
        await saveNotificationAfterWorkflow({
            recipient: request.donation.donor,
            type: "volunteer_claimed",
            title: "Volunteer assigned",
            message: "A volunteer has claimed pickup of your approved donation.",
            request: request._id,
            donation: request.donation._id,
            assignment: assignment._id,
            eventKey: `assignment:${assignment._id}:claimed:donor`
        }, "donor volunteer claim");

        res.status(201).json({
            message: "Delivery task claimed successfully!",
            assignment
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Another volunteer has already claimed this task."
            });
        }

        res.status(500).json({ message: error.message });
    }
});


// GET: View volunteer's own tasks
router.get("/my-tasks", protect, allowRoles("volunteer"), async (req, res) => {
    try {
        const assignments = await Assignment.find({
            volunteer: req.user._id
        })
            .populate({
                path: "request",
                populate: [
                    {
                        path: "donation",
                        populate: {
                            path: "donor",
                            select: "name phone area"
                        }
                    },
                    {
                        path: "ngo",
                        select: "name phone area"
                    }
                ]
            });

        res.json(assignments);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});


// PUT: Mark food as picked up
router.put("/:assignmentId/pickup", protect, allowRoles("volunteer"), async (req, res) => {
    try {
        const assignment = await Assignment.findOne({
            _id: req.params.assignmentId,
            volunteer: req.user._id
        }).populate({
            path: "request",
            populate: { path: "donation" }
        });

        if (!assignment) {
            return res.status(404).json({
                message: "Assignment not found."
            });
        }

        if (assignment.pickupStatus !== "pending") {
            return res.status(409).json({
                message: "Food has already been picked up."
            });
        }

        if (
            assignment.request?.status !== "approved" ||
            assignment.request?.donation?.status !== "approved" ||
            assignment.request.donation.pickupDeadline <= new Date()
        ) {
            return res.status(409).json({
                message: "The pickup deadline has passed. This task cannot be picked up."
            });
        }

        const updatedAssignment = await Assignment.findOneAndUpdate(
            {
                _id: assignment._id,
                volunteer: req.user._id,
                pickupStatus: "pending",
                deliveryStatus: "pending"
            },
            {
                $set: {
                    pickupStatus: "picked_up",
                    pickedUpAt: new Date()
                }
            },
            { new: true, runValidators: true }
        );

        if (!updatedAssignment) {
            return res.status(409).json({
                message: "This task was updated by another request. Refresh and try again."
            });
        }

        await saveNotificationAfterWorkflow({
            recipient: assignment.request.ngo,
            type: "volunteer_picked_up",
            title: "Donation picked up",
            message: "The volunteer has picked up food for your approved request.",
            request: assignment.request._id,
            donation: assignment.request.donation._id,
            assignment: assignment._id,
            eventKey: `assignment:${assignment._id}:picked-up`
        }, "volunteer pickup");
        await saveNotificationAfterWorkflow({
            recipient: assignment.request.donation.donor,
            type: "volunteer_picked_up",
            title: "Food picked up",
            message: "A volunteer has picked up your donation.",
            request: assignment.request._id,
            donation: assignment.request.donation._id,
            assignment: assignment._id,
            eventKey: `assignment:${assignment._id}:picked-up:donor`
        }, "donor volunteer pickup");

        res.json({
            message: "Food picked up successfully!",
            assignment: updatedAssignment
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});


// PUT: Mark food as delivered
router.put("/:assignmentId/deliver", protect, allowRoles("volunteer"), async (req, res) => {
    try {
        const assignment = await Assignment.findOne({
            _id: req.params.assignmentId,
            volunteer: req.user._id
        }).populate({
            path: "request",
            select: "ngo donation",
            populate: { path: "donation", select: "donor" }
        });

        if (!assignment) {
            return res.status(404).json({
                message: "Assignment not found."
            });
        }

        if (assignment.pickupStatus !== "picked_up") {
            return res.status(400).json({
                message: "Pick up the food before marking it delivered."
            });
        }

        if (assignment.deliveryStatus === "delivered") {
            return res.status(400).json({
                message: "Food has already been delivered."
            });
        }

        const updatedAssignment = await Assignment.findOneAndUpdate(
            {
                _id: assignment._id,
                volunteer: req.user._id,
                pickupStatus: "picked_up",
                deliveryStatus: "pending"
            },
            {
                $set: {
                    deliveryStatus: "delivered",
                    deliveredAt: new Date()
                }
            },
            { new: true, runValidators: true }
        );

        if (!updatedAssignment) {
            return res.status(409).json({
                message: "This task was updated by another request. Refresh and try again."
            });
        }

        if (assignment.request?._id && assignment.request.ngo) {
            await saveNotificationAfterWorkflow({
                recipient: assignment.request.ngo,
                type: "delivery_completed",
                title: "Delivery completed",
                message: "Your donation has been delivered. Please confirm receipt.",
                request: assignment.request._id,
                donation: assignment.request.donation,
                assignment: assignment._id,
                eventKey: `assignment:${assignment._id}:delivered`
            }, "volunteer delivery");
            if (assignment.request.donation?.donor) {
                await saveNotificationAfterWorkflow({
                    recipient: assignment.request.donation.donor,
                    type: "delivery_completed",
                    title: "Delivery completed",
                    message: "Your donation has been delivered. The NGO can now confirm receipt.",
                    request: assignment.request._id,
                    donation: assignment.request.donation._id,
                    assignment: assignment._id,
                    eventKey: `assignment:${assignment._id}:delivered:donor`
                }, "donor delivery");
            } else {
                console.error("Donor notification could not be created after volunteer delivery because the donor record is missing.", {
                    assignmentId: String(assignment._id)
                });
            }
        } else {
            console.error("Notification could not be created after volunteer delivery because the related NGO request is missing.", {
                assignmentId: String(assignment._id)
            });
        }

        res.json({
            message: "Food delivered successfully! Waiting for NGO confirmation.",
            assignment: updatedAssignment
        });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
