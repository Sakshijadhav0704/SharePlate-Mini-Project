
const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/User");
const Donation = require("../models/Donation");
const Request = require("../models/Request");
const Assignment = require("../models/Assignment");
const Notification = require("../models/Notification");

const { protect, allowRoles } = require("../middleware/auth");

const router = express.Router();

const USER_ROLES = ["donor", "ngo", "volunteer"];
const USER_SAFE_FIELDS = "name email phone role area isVerified createdAt";
const DEFAULT_USER_PAGE_SIZE = 10;
const MAX_USER_PAGE_SIZE = 100;
const DEFAULT_NGO_PAGE_SIZE = 10;
const MAX_NGO_PAGE_SIZE = 100;
const MAX_PAGE_SKIP = 2147483647;
const DONATION_STATUSES = Donation.schema.path("status").enumValues;
const DONATION_FOOD_TYPES = Donation.schema.path("foodType").enumValues;
const REQUEST_STATUSES = Request.schema.path("status").enumValues;

const parsePositiveInteger = (value, fallback) => {
    if (value === undefined) return { value: fallback };
    if (typeof value !== "string" || !/^\d+$/.test(value)) return { error: true };

    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) return { error: true };
    return { value: parsed };
};

const getSafeSkip = (page, pageSize) => {
    const skip = (page - 1) * pageSize;
    return Number.isSafeInteger(skip) && skip <= MAX_PAGE_SKIP ? skip : null;
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// LIST USERS FOR ADMIN MANAGEMENT (ADMIN ACCOUNTS ARE EXCLUDED)
router.get("/users", protect, allowRoles("admin"), async (req, res) => {
    const pageResult = parsePositiveInteger(req.query.page, 1);
    const limitResult = parsePositiveInteger(req.query.limit, DEFAULT_USER_PAGE_SIZE);

    if (pageResult.error) {
        return res.status(400).json({ message: "page must be a positive integer." });
    }
    if (limitResult.error || limitResult.value > MAX_USER_PAGE_SIZE) {
        return res.status(400).json({ message: `limit must be a positive integer no greater than ${MAX_USER_PAGE_SIZE}.` });
    }

    const page = pageResult.value;
    const pageSize = limitResult.value;
    const skip = getSafeSkip(page, pageSize);
    if (skip === null) {
        return res.status(400).json({ message: `page is too large for the selected limit.` });
    }
    const { role, search } = req.query;

    if (role !== undefined && (typeof role !== "string" || !USER_ROLES.includes(role))) {
        return res.status(400).json({ message: "role must be donor, ngo, or volunteer." });
    }
    if (search !== undefined && typeof search !== "string") {
        return res.status(400).json({ message: "search must be a string." });
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch.length > 100) {
        return res.status(400).json({ message: "search cannot exceed 100 characters." });
    }

    const query = { role: role ? role : { $in: USER_ROLES } };
    if (trimmedSearch) {
        const safeSearch = new RegExp(escapeRegExp(trimmedSearch), "i");
        query.$or = [
            { name: safeSearch },
            { email: safeSearch },
            { area: safeSearch }
        ];
    }

    try {
        const [users, total] = await Promise.all([
            User.find(query)
                .select(USER_SAFE_FIELDS)
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(pageSize)
                .lean(),
            User.countDocuments(query)
        ]);

        return res.json({
            users,
            pagination: {
                total,
                currentPage: page,
                totalPages: Math.ceil(total / pageSize),
                pageSize
            }
        });
    } catch (error) {
        console.error("Admin user list query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load users." });
    }
});

// VIEW A SAFE USER PROFILE FOR ADMIN MANAGEMENT
router.get("/users/:id", protect, allowRoles("admin"), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid user ID." });
    }

    try {
        const user = await User.findOne({
            _id: req.params.id,
            role: { $in: USER_ROLES }
        }).select(USER_SAFE_FIELDS).lean();

        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        return res.json({ user });
    } catch (error) {
        console.error("Admin user detail query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load user details." });
    }
});

// READ-ONLY ADMIN DONATION MONITORING
router.get("/donations", protect, allowRoles("admin"), async (req, res) => {
    const pageResult = parsePositiveInteger(req.query.page, 1);
    const limitResult = parsePositiveInteger(req.query.limit, DEFAULT_USER_PAGE_SIZE);

    if (pageResult.error) {
        return res.status(400).json({ message: "page must be a positive integer." });
    }
    if (limitResult.error || limitResult.value > MAX_USER_PAGE_SIZE) {
        return res.status(400).json({ message: `limit must be a positive integer no greater than ${MAX_USER_PAGE_SIZE}.` });
    }

    const page = pageResult.value;
    const pageSize = limitResult.value;
    const skip = getSafeSkip(page, pageSize);
    if (skip === null) {
        return res.status(400).json({ message: `page is too large for the selected limit.` });
    }
    const { status, foodType, search } = req.query;

    if (status !== undefined && (typeof status !== "string" || !DONATION_STATUSES.includes(status))) {
        return res.status(400).json({ message: `status must be one of: ${DONATION_STATUSES.join(", ")}.` });
    }
    if (foodType !== undefined && (typeof foodType !== "string" || !DONATION_FOOD_TYPES.includes(foodType))) {
        return res.status(400).json({ message: `foodType must be one of: ${DONATION_FOOD_TYPES.join(", ")}.` });
    }
    if (search !== undefined && typeof search !== "string") {
        return res.status(400).json({ message: "search must be a string." });
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch.length > 100) {
        return res.status(400).json({ message: "search cannot exceed 100 characters." });
    }

    const query = {};
    const queryConditions = [];
    const now = new Date();
    if (status === "expired") {
        queryConditions.push({
            $or: [
                { status: "expired" },
                { status: { $in: ["available", "requested"] }, pickupDeadline: { $lte: now } }
            ]
        });
    } else if (status) {
        query.status = status;
    }
    if (foodType) query.foodType = foodType;

    try {
        if (trimmedSearch) {
            const safeSearch = new RegExp(escapeRegExp(trimmedSearch), "i");
            const donorIds = await User.find({
                role: "donor",
                $or: [
                    { name: safeSearch },
                    { email: safeSearch },
                    { area: safeSearch }
                ]
            }).distinct("_id");

            queryConditions.push({ $or: [
                { foodName: safeSearch },
                { area: safeSearch },
                { donor: { $in: donorIds } }
            ] });
        }

        if (queryConditions.length) query.$and = queryConditions;

        const [donations, total] = await Promise.all([
            Donation.find(query)
                .select("foodName foodType quantity unit description area preparedAt pickupDeadline status createdAt donor")
                .populate("donor", "name email phone area")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(pageSize)
                .lean(),
            Donation.countDocuments(query)
        ]);

        const donationIds = donations.map((donation) => donation._id);
        const requests = donationIds.length
            ? await Request.find({ donation: { $in: donationIds } })
                .select("donation ngo requestedQuantity status receiptConfirmed")
                .populate("ngo", "name")
                .lean()
            : [];
        const requestIds = requests.map((request) => request._id);
        const assignments = requestIds.length
            ? await Assignment.find({ request: { $in: requestIds } })
                .select("request volunteer pickupStatus deliveryStatus pickedUpAt deliveredAt")
                .populate("volunteer", "name email")
                .lean()
            : [];

        const assignmentByRequest = new Map(assignments.map((assignment) => [
            String(assignment.request),
            {
                _id: assignment._id,
                volunteer: assignment.volunteer
                    ? { name: assignment.volunteer.name, email: assignment.volunteer.email }
                    : null,
                pickupStatus: assignment.pickupStatus,
                deliveryStatus: assignment.deliveryStatus,
                pickedUpAt: assignment.pickedUpAt,
                deliveredAt: assignment.deliveredAt
            }
        ]));
        const requestsByDonation = new Map();

        for (const request of requests) {
            const donationId = String(request.donation);
            const donationRequests = requestsByDonation.get(donationId) || [];
            donationRequests.push({
                _id: request._id,
                ngo: request.ngo ? { name: request.ngo.name } : null,
                requestedQuantity: request.requestedQuantity,
                status: request.status,
                receiptConfirmed: request.receiptConfirmed,
                assignment: assignmentByRequest.get(String(request._id)) || null
            });
            requestsByDonation.set(donationId, donationRequests);
        }

        const responseDonations = donations.map((donation) => {
            const effectiveStatus =
                ["available", "requested"].includes(donation.status) && donation.pickupDeadline <= now
                    ? "expired"
                    : donation.status;

            return {
                _id: donation._id,
                foodName: donation.foodName,
                foodType: donation.foodType,
                quantity: donation.quantity,
                unit: donation.unit,
                description: donation.description,
                area: donation.area,
                preparedAt: donation.preparedAt,
                pickupDeadline: donation.pickupDeadline,
                status: donation.status,
                effectiveStatus,
                createdAt: donation.createdAt,
                donor: donation.donor
                    ? {
                        name: donation.donor.name,
                        email: donation.donor.email,
                        phone: donation.donor.phone,
                        area: donation.donor.area
                    }
                    : null,
                requests: requestsByDonation.get(String(donation._id)) || []
            };
        });

        return res.json({
            donations: responseDonations,
            pagination: {
                total,
                currentPage: page,
                totalPages: Math.ceil(total / pageSize),
                pageSize
            }
        });
    } catch (error) {
        console.error("Admin donation list query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load donations." });
    }
});

// READ-ONLY ADMIN REQUEST MONITORING
router.get("/requests", protect, allowRoles("admin"), async (req, res) => {
    const pageResult = parsePositiveInteger(req.query.page, 1);
    const limitResult = parsePositiveInteger(req.query.limit, DEFAULT_USER_PAGE_SIZE);

    if (pageResult.error) {
        return res.status(400).json({ message: "page must be a positive integer." });
    }
    if (limitResult.error || limitResult.value > MAX_USER_PAGE_SIZE) {
        return res.status(400).json({ message: `limit must be a positive integer no greater than ${MAX_USER_PAGE_SIZE}.` });
    }

    const page = pageResult.value;
    const pageSize = limitResult.value;
    const skip = getSafeSkip(page, pageSize);
    if (skip === null) {
        return res.status(400).json({ message: `page is too large for the selected limit.` });
    }
    const { status, search } = req.query;

    if (status !== undefined && (typeof status !== "string" || (status !== "all" && !REQUEST_STATUSES.includes(status)))) {
        return res.status(400).json({ message: `status must be one of: all, ${REQUEST_STATUSES.join(", ")}.` });
    }
    if (search !== undefined && typeof search !== "string") {
        return res.status(400).json({ message: "search must be a string." });
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch.length > 100) {
        return res.status(400).json({ message: "search cannot exceed 100 characters." });
    }

    const query = {};
    if (status && status !== "all") query.status = status;

    try {
        if (trimmedSearch) {
            const safeSearch = new RegExp(escapeRegExp(trimmedSearch), "i");
            const matchingUsers = await User.find({
                role: { $in: ["ngo", "donor"] },
                $or: [
                    { name: safeSearch },
                    { area: safeSearch }
                ]
            }).select("_id role").lean();

            const matchingNgoIds = matchingUsers
                .filter((user) => user.role === "ngo")
                .map((user) => user._id);
            const matchingDonorIds = matchingUsers
                .filter((user) => user.role === "donor")
                .map((user) => user._id);
            const matchingDonationIds = await Donation.find({
                $or: [
                    { foodName: safeSearch },
                    { area: safeSearch },
                    { donor: { $in: matchingDonorIds } }
                ]
            }).distinct("_id");

            query.$or = [
                { donation: { $in: matchingDonationIds } },
                { ngo: { $in: matchingNgoIds } }
            ];
        }

        const [requestRecords, total] = await Promise.all([
            Request.find(query)
                .select("donation ngo requestedQuantity matchScore status receiptConfirmed createdAt updatedAt")
                .populate({
                    path: "donation",
                    select: "foodName foodType quantity unit area pickupDeadline preparedAt status donor",
                    populate: { path: "donor", select: "name email phone area" }
                })
                .populate("ngo", "name email phone area isVerified")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(pageSize)
                .lean(),
            Request.countDocuments(query)
        ]);

        const requestIds = requestRecords.map((request) => request._id);
        const assignments = requestIds.length
            ? await Assignment.find({ request: { $in: requestIds } })
                .select("request volunteer pickupStatus deliveryStatus pickedUpAt deliveredAt")
                .populate("volunteer", "name email phone")
                .lean()
            : [];
        const assignmentByRequest = new Map(assignments.map((assignment) => [
            String(assignment.request),
            {
                volunteer: assignment.volunteer
                    ? {
                        name: assignment.volunteer.name,
                        email: assignment.volunteer.email,
                        phone: assignment.volunteer.phone
                    }
                    : null,
                pickupStatus: assignment.pickupStatus,
                deliveryStatus: assignment.deliveryStatus,
                pickedUpAt: assignment.pickedUpAt,
                deliveredAt: assignment.deliveredAt
            }
        ]));

        const now = new Date();
        const requests = requestRecords.map((request) => {
            const assignment = assignmentByRequest.get(String(request._id)) || null;
            const donation = request.donation;
            const overduePendingRequest = request.status === "pending" &&
                donation?.pickupDeadline &&
                new Date(donation.pickupDeadline) <= now &&
                assignment?.deliveryStatus !== "delivered";

            return {
                _id: request._id,
                requestedQuantity: request.requestedQuantity,
                matchScore: request.matchScore,
                status: request.status,
                effectiveStatus: overduePendingRequest ? "rejected" : request.status,
                receiptConfirmed: request.receiptConfirmed,
                createdAt: request.createdAt,
                updatedAt: request.updatedAt,
                donation: donation
                    ? {
                        foodName: donation.foodName,
                        foodType: donation.foodType,
                        quantity: donation.quantity,
                        unit: donation.unit,
                        area: donation.area,
                        pickupDeadline: donation.pickupDeadline,
                        preparedAt: donation.preparedAt,
                        status: donation.status,
                        donor: donation.donor
                            ? {
                                name: donation.donor.name,
                                email: donation.donor.email,
                                phone: donation.donor.phone,
                                area: donation.donor.area
                            }
                            : null
                    }
                    : null,
                ngo: request.ngo
                    ? {
                        name: request.ngo.name,
                        email: request.ngo.email,
                        phone: request.ngo.phone,
                        area: request.ngo.area,
                        isVerified: request.ngo.isVerified
                    }
                    : null,
                assignment
            };
        });

        return res.json({
            requests,
            pagination: {
                total,
                currentPage: page,
                totalPages: Math.ceil(total / pageSize),
                pageSize
            }
        });
    } catch (error) {
        console.error("Admin request list query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load requests." });
    }
});

// VIEW REGISTERED NGOs
router.get("/ngos", protect, allowRoles("admin"), async (req, res) => {
    const pageResult = parsePositiveInteger(req.query.page, 1);
    const limitResult = parsePositiveInteger(req.query.limit, DEFAULT_NGO_PAGE_SIZE);

    if (pageResult.error) {
        return res.status(400).json({ message: "page must be a positive integer." });
    }
    if (limitResult.error || limitResult.value > MAX_NGO_PAGE_SIZE) {
        return res.status(400).json({ message: `limit must be a positive integer no greater than ${MAX_NGO_PAGE_SIZE}.` });
    }

    const page = pageResult.value;
    const pageSize = limitResult.value;
    const skip = getSafeSkip(page, pageSize);
    if (skip === null) {
        return res.status(400).json({ message: "page is too large for the selected limit." });
    }

    const search = req.query.search;
    if (search !== undefined && typeof search !== "string") {
        return res.status(400).json({ message: "search must be a string." });
    }
    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch.length > 100) {
        return res.status(400).json({ message: "search cannot exceed 100 characters." });
    }

    const query = { role: "ngo" };
    if (trimmedSearch) {
        const safeSearch = new RegExp(escapeRegExp(trimmedSearch), "i");
        query.$or = [{ name: safeSearch }, { email: safeSearch }, { area: safeSearch }];
    }

    try {
        const [ngos, total] = await Promise.all([
            User.find(query)
            .select("-password")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(pageSize),
            User.countDocuments(query)
        ]);

        res.json({
            ngos,
            pagination: {
                total,
                currentPage: page,
                totalPages: Math.ceil(total / pageSize),
                pageSize
            }
        });

    } catch (error) {
        console.error("Admin NGO list query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        res.status(500).json({
            message: "Unable to load NGOs."
        });
    }
});


// VERIFY OR REJECT NGO
router.put("/ngos/:id/verify", protect, allowRoles("admin"), async (req, res) => {
    try {
        const { isVerified } = req.body || {};

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid NGO ID."
            });
        }

        if (typeof isVerified !== "boolean") {
            return res.status(400).json({
                message: "isVerified must be true or false."
            });
        }

        let ngo = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "ngo",
                isVerified: { $ne: isVerified }
            },
            {
                isVerified: isVerified
            },
            {
                new: true,
                runValidators: true
            }
        ).select("-password");
        const verificationChanged = Boolean(ngo);

        if (!ngo) {
            ngo = await User.findOne({
                _id: req.params.id,
                role: "ngo"
            }).select("-password");
        }

        if (!ngo) {
            return res.status(404).json({
                message: "NGO not found."
            });
        }

        const notificationType = isVerified ? "ngo_verified" : "ngo_rejected";
        // User.updatedAt remains stable across retries of the same transition and
        // changes when a later verification transition actually changes the user.
        const eventKey = `ngo:${ngo._id}:verification:${isVerified}:${ngo.updatedAt?.getTime() || Date.now()}`;

        if (verificationChanged || ngo.updatedAt) {
            try {
                await Notification.createOnce({
                    recipient: ngo._id,
                    type: notificationType,
                    title: isVerified ? "NGO verified" : "NGO verification update",
                    message: isVerified
                        ? "Your NGO account has been verified. You can now access the donation marketplace."
                        : "Your NGO verification was rejected by an administrator.",
                    eventKey
                });
            } catch (error) {
                if (error.code !== 11000) {
                    console.error("Notification persistence failed after NGO verification.", {
                        eventKey,
                        errorName: error.name,
                        errorCode: error.code
                    });
                }
            }
        }

        res.json({
            message: isVerified
                ? "NGO verified successfully!"
                : "NGO verification rejected.",
            ngo
        });

    } catch (error) {
        console.error("NGO verification failed.", {
            errorName: error.name,
            errorCode: error.code
        });

        res.status(500).json({
            message: "Unable to update NGO verification."
        });
    }
});


// ADMIN DASHBOARD STATISTICS
router.get("/dashboard", protect, allowRoles("admin"), async (req, res) => {
    try {
        const now = new Date();

        const totalUsers = await User.countDocuments();

        const totalDonors = await User.countDocuments({
            role: "donor"
        });

        const totalNGOs = await User.countDocuments({
            role: "ngo"
        });

        const verifiedNGOs = await User.countDocuments({
            role: "ngo",
            isVerified: true
        });

        const totalVolunteers = await User.countDocuments({
            role: "volunteer"
        });

        const totalDonations = await Donation.countDocuments();

        const availableDonations = await Donation.countDocuments({
            status: "available",
            pickupDeadline: { $gt: now }
        });

        const completedDonations = await Donation.countDocuments({
            status: "completed"
        });

        const totalRequests = await Request.countDocuments();

        res.json({
            totalUsers,
            totalDonors,
            totalNGOs,
            verifiedNGOs,
            totalVolunteers,
            totalDonations,
            availableDonations,
            completedDonations,
            totalRequests
        });

    } catch (error) {
        console.error("Admin dashboard statistics query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        res.status(500).json({
            message: "Unable to load dashboard statistics."
        });
    }
});

// READ-ONLY ADMIN ANALYTICS
router.get("/analytics", protect, allowRoles("admin"), async (req, res) => {
    const { startDate, endDate } = req.query;
    const isStrictDate = (value) => {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const parsed = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    };

    if (startDate !== undefined && !isStrictDate(startDate)) {
        return res.status(400).json({ message: "startDate must be a valid date in YYYY-MM-DD format." });
    }
    if (endDate !== undefined && !isStrictDate(endDate)) {
        return res.status(400).json({ message: "endDate must be a valid date in YYYY-MM-DD format." });
    }

    const dateMatch = {};
    if (startDate !== undefined || endDate !== undefined) {
        dateMatch.createdAt = {};
        if (startDate !== undefined) {
            dateMatch.createdAt.$gte = new Date(`${startDate}T00:00:00.000Z`);
        }
        if (endDate !== undefined) {
            const endExclusive = new Date(`${endDate}T00:00:00.000Z`);
            endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
            dateMatch.createdAt.$lt = endExclusive;
        }
        if (dateMatch.createdAt.$gte && dateMatch.createdAt.$lt && dateMatch.createdAt.$gte >= dateMatch.createdAt.$lt) {
            return res.status(400).json({ message: "startDate must not be later than endDate." });
        }
    }

    const now = new Date();
    const monthlyTrend = [
        { $match: { createdAt: { $type: "date" } } },
        {
            $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: "UTC" } },
                value: { $sum: 1 }
            }
        },
        { $sort: { _id: 1 } }
    ];

    try {
        const [donationFacets, requestFacets, userFacets] = await Promise.all([
            Donation.aggregate([
                { $match: dateMatch },
                { $project: { createdAt: 1, status: 1, pickupDeadline: 1, foodType: 1, area: 1, unit: 1, quantity: 1 } },
                {
                    $facet: {
                        summary: [{
                            $group: {
                                _id: null,
                                totalDonations: { $sum: 1 },
                                storedAvailableDonations: { $sum: { $cond: [{ $eq: ["$status", "available"] }, 1, 0] } },
                                availableDonations: {
                                    $sum: {
                                        $cond: [
                                            { $and: [{ $eq: ["$status", "available"] }, { $gt: ["$pickupDeadline", now] }] },
                                            1,
                                            0
                                        ]
                                    }
                                },
                                completedDonations: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
                                storedExpiredDonations: { $sum: { $cond: [{ $eq: ["$status", "expired"] }, 1, 0] } },
                                overdueAvailableDonations: {
                                    $sum: {
                                        $cond: [
                                            { $and: [{ $eq: ["$status", "available"] }, { $lte: ["$pickupDeadline", now] }] },
                                            1,
                                            0
                                        ]
                                    }
                                },
                                overdueRequestedDonations: {
                                    $sum: {
                                        $cond: [
                                            { $and: [{ $eq: ["$status", "requested"] }, { $lte: ["$pickupDeadline", now] }] },
                                            1,
                                            0
                                        ]
                                    }
                                }
                            }
                        }],
                        byStoredStatus: [
                            { $group: { _id: { $ifNull: ["$status", "Unknown"] }, value: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        byFoodType: [
                            { $group: { _id: { $ifNull: ["$foodType", "Unknown"] }, value: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        byArea: [
                            { $group: { _id: { $ifNull: ["$area", "Unknown"] }, value: { $sum: 1 } } },
                            { $sort: { value: -1, _id: 1 } }
                        ],
                        monthly: monthlyTrend,
                        completedQuantityByUnit: [
                            { $match: { status: "completed" } },
                            { $group: { _id: { $ifNull: ["$unit", "Unknown"] }, quantity: { $sum: "$quantity" }, donations: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        completedQuantityByAreaAndUnit: [
                            { $match: { status: "completed" } },
                            { $group: { _id: { area: { $ifNull: ["$area", "Unknown"] }, unit: { $ifNull: ["$unit", "Unknown"] } }, quantity: { $sum: "$quantity" }, donations: { $sum: 1 } } },
                            { $sort: { "_id.area": 1, "_id.unit": 1 } }
                        ]
                    }
                }
            ]),
            Request.aggregate([
                { $match: dateMatch },
                { $project: { createdAt: 1, status: 1, receiptConfirmed: 1 } },
                {
                    $facet: {
                        summary: [{
                            $group: {
                                _id: null,
                                totalRequests: { $sum: 1 },
                                pendingRequests: { $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] } },
                                approvedRequests: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
                                rejectedRequests: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
                                completedRequests: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
                                receiptConfirmedRequests: { $sum: { $cond: [{ $eq: ["$receiptConfirmed", true] }, 1, 0] } },
                                notReceiptConfirmedRequests: { $sum: { $cond: [{ $eq: ["$receiptConfirmed", true] }, 0, 1] } }
                            }
                        }],
                        byStoredStatus: [
                            { $group: { _id: { $ifNull: ["$status", "Unknown"] }, value: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        byReceiptConfirmation: [
                            { $group: { _id: { $cond: [{ $eq: ["$receiptConfirmed", true] }, "Confirmed", "Not confirmed"] }, value: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        monthly: monthlyTrend
                    }
                }
            ]),
            User.aggregate([
                { $match: dateMatch },
                { $project: { createdAt: 1, role: 1, isVerified: 1 } },
                {
                    $facet: {
                        summary: [{
                            $group: {
                                _id: null,
                                totalUsers: { $sum: 1 },
                                donors: { $sum: { $cond: [{ $eq: ["$role", "donor"] }, 1, 0] } },
                                ngos: { $sum: { $cond: [{ $eq: ["$role", "ngo"] }, 1, 0] } },
                                verifiedNGOs: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "ngo"] }, { $eq: ["$isVerified", true] }] }, 1, 0] } },
                                unverifiedNGOs: { $sum: { $cond: [{ $and: [{ $eq: ["$role", "ngo"] }, { $ne: ["$isVerified", true] }] }, 1, 0] } },
                                volunteers: { $sum: { $cond: [{ $eq: ["$role", "volunteer"] }, 1, 0] } }
                            }
                        }],
                        byRole: [
                            { $group: { _id: { $ifNull: ["$role", "Unknown"] }, value: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        ngoVerification: [
                            { $match: { role: "ngo" } },
                            { $group: { _id: { $cond: [{ $eq: ["$isVerified", true] }, "Verified", "Unverified"] }, value: { $sum: 1 } } },
                            { $sort: { _id: 1 } }
                        ],
                        monthly: monthlyTrend
                    }
                }
            ])
        ]);

        const donations = donationFacets[0] || {};
        const requests = requestFacets[0] || {};
        const users = userFacets[0] || {};
        const donationSummary = donations.summary?.[0] || {};
        const requestSummary = requests.summary?.[0] || {};
        const userSummary = users.summary?.[0] || {};
        const monthKey = (date) => date.toISOString().slice(0, 7);
        const monthDate = (key) => new Date(`${key}-01T00:00:00.000Z`);
        const observedMonths = [donations.monthly, requests.monthly, users.monthly]
            .flat()
            .map((item) => item._id)
            .filter((key) => /^\d{4}-\d{2}$/.test(key))
            .sort();
        let rangeStart = startDate
            ? monthKey(new Date(`${startDate}T00:00:00.000Z`))
            : observedMonths[0] || (endDate ? monthKey(new Date(`${endDate}T00:00:00.000Z`)) : monthKey(now));
        const rangeEnd = endDate
            ? monthKey(new Date(`${endDate}T00:00:00.000Z`))
            : monthKey(now) < rangeStart ? rangeStart : monthKey(now);
        if (!startDate && rangeStart > rangeEnd) rangeStart = rangeEnd;
        const monthlyKeys = [];
        for (let month = monthDate(rangeStart); month <= monthDate(rangeEnd); month.setUTCMonth(month.getUTCMonth() + 1)) {
            monthlyKeys.push(monthKey(month));
        }
        const fillMonthlyGaps = (items = []) => {
            const valuesByMonth = new Map(items.map((item) => [item._id, Number(item.value || 0)]));
            return monthlyKeys.map((key) => ({ _id: key, value: valuesByMonth.get(key) || 0 }));
        };
        const chartValues = (items = []) => items.map((item) => ({
            label: String(item._id ?? "Unknown"),
            value: Number(item.value || 0)
        }));

        const overdueAvailableDonations = donationSummary.overdueAvailableDonations || 0;
        const overdueRequestedDonations = donationSummary.overdueRequestedDonations || 0;

        return res.json({
            dateRange: {
                startDate: startDate || null,
                endDate: endDate || null,
                timezone: "UTC"
            },
            interpretation: "Date-filtered records are grouped by createdAt; status values represent current stored statuses, not historical statuses at that date.",
            summary: {
                totalDonations: donationSummary.totalDonations || 0,
                availableDonations: donationSummary.availableDonations || 0,
                completedDonations: donationSummary.completedDonations || 0,
                totalRequests: requestSummary.totalRequests || 0,
                pendingRequests: requestSummary.pendingRequests || 0,
                approvedRequests: requestSummary.approvedRequests || 0,
                rejectedRequests: requestSummary.rejectedRequests || 0,
                completedRequests: requestSummary.completedRequests || 0,
                receiptConfirmedRequests: requestSummary.receiptConfirmedRequests || 0,
                totalUsers: userSummary.totalUsers || 0,
                donors: userSummary.donors || 0,
                ngos: userSummary.ngos || 0,
                verifiedNGOs: userSummary.verifiedNGOs || 0,
                unverifiedNGOs: userSummary.unverifiedNGOs || 0,
                volunteers: userSummary.volunteers || 0
            },
            donations: {
                byStoredStatus: chartValues(donations.byStoredStatus),
                byFoodType: chartValues(donations.byFoodType),
                byArea: chartValues(donations.byArea),
                monthlyCreationTrend: chartValues(fillMonthlyGaps(donations.monthly)),
                storedStatusCounts: {
                    available: donationSummary.storedAvailableDonations || 0,
                    completed: donationSummary.completedDonations || 0,
                    expired: donationSummary.storedExpiredDonations || 0
                },
                effectiveExpiry: {
                    storedExpired: donationSummary.storedExpiredDonations || 0,
                    overdueAvailable: overdueAvailableDonations,
                    overdueRequested: overdueRequestedDonations,
                    derivedOverdueTotal: overdueAvailableDonations + overdueRequestedDonations,
                    effectiveExpiredTotal: (donationSummary.storedExpiredDonations || 0) + overdueAvailableDonations + overdueRequestedDonations
                }
            },
            requests: {
                byStoredStatus: chartValues(requests.byStoredStatus),
                byReceiptConfirmation: chartValues(requests.byReceiptConfirmation),
                monthlyCreationTrend: chartValues(fillMonthlyGaps(requests.monthly))
            },
            users: {
                byRole: chartValues(users.byRole),
                ngoVerification: chartValues(users.ngoVerification),
                monthlyRegistrationTrend: chartValues(fillMonthlyGaps(users.monthly))
            },
            impact: {
                completedQuantityByUnit: (donations.completedQuantityByUnit || []).map((item) => ({
                    unit: String(item._id ?? "Unknown"),
                    quantity: Number(item.quantity || 0),
                    donations: Number(item.donations || 0)
                })),
                completedQuantityByAreaAndUnit: (donations.completedQuantityByAreaAndUnit || []).map((item) => ({
                    area: String(item._id?.area ?? "Unknown"),
                    unit: String(item._id?.unit ?? "Unknown"),
                    quantity: Number(item.quantity || 0),
                    donations: Number(item.donations || 0)
                }))
            }
        });
    } catch (error) {
        console.error("Admin analytics aggregation failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load admin analytics." });
    }
});

module.exports = router;
