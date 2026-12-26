
const express = require("express");
const Donation = require("../models/Donation");
const { protect, allowRoles } = require("../middleware/auth");

const router = express.Router();

// DONOR: CREATE FOOD DONATION
router.post("/", protect, allowRoles("donor"), async (req, res) => {
    try {
        const {
            foodName,
            foodType,
            quantity,
            unit,
            description,
            area,
            preparedAt,
            pickupDeadline
        } = req.body;

        if (
            !foodName ||
            !foodType ||
            !quantity ||
            !unit ||
            !area ||
            !preparedAt ||
            !pickupDeadline
        ) {
            return res.status(400).json({
                message: "Please fill all required fields."
            });
        }

        if (Number(quantity) <= 0) {
            return res.status(400).json({
                message: "Quantity must be greater than zero."
            });
        }

        const parsedPickupDeadline = new Date(pickupDeadline);
        if (
            Number.isNaN(parsedPickupDeadline.getTime()) ||
            parsedPickupDeadline <= new Date()
        ) {
            return res.status(400).json({
                message: "Pickup deadline must be in the future."
            });
        }

        const donation = await Donation.create({
            donor: req.user._id,
            foodName,
            foodType,
            quantity: Number(quantity),
            unit,
            description,
            area,
            preparedAt,
            pickupDeadline,
            status: "available"
        });

        res.status(201).json({
            message: "Food donation added successfully!",
            donation
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// DONOR: VIEW OWN DONATIONS
router.get("/mine", protect, allowRoles("donor"), async (req, res) => {
    try {
        const now = new Date();
        const donations = await Donation.find({
            donor: req.user._id
        }).sort({ createdAt: -1 });

        res.json(donations.map(donation => {
            const responseDonation = donation.toObject();

            if (
                responseDonation.status === "available" &&
                responseDonation.pickupDeadline <= now
            ) {
                responseDonation.status = "expired";
            }

            return responseDonation;
        }));

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// NGO: VIEW AVAILABLE DONATIONS
router.get("/", protect, allowRoles("ngo"), async (req, res) => {
    try {
        if (!req.user.isVerified) {
            return res.status(403).json({
                message: "NGO verification is required."
            });
        }

        const now = new Date();

        const donations = await Donation.find({
            status: "available",
            pickupDeadline: { $gt: now }
        })
            .populate("donor", "name area")
            .sort({ pickupDeadline: 1 });

        res.json(donations);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// DONOR: UPDATE DONATION
router.put("/:id", protect, allowRoles("donor"), async (req, res) => {
    try {
        const donation = await Donation.findOne({
            _id: req.params.id,
            donor: req.user._id
        });

        if (!donation) {
            return res.status(404).json({
                message: "Donation not found."
            });
        }

        if (donation.status !== "available") {
            return res.status(400).json({
                message: "Only available donations can be updated."
            });
        }

        const now = new Date();
        if (donation.pickupDeadline <= now) {
            await Donation.updateOne(
                {
                    _id: donation._id,
                    status: "available",
                    pickupDeadline: { $lte: now }
                },
                { $set: { status: "expired" } }
            );

            return res.status(409).json({
                message: "Expired donations cannot be updated."
            });
        }

        const nextPickupDeadline = req.body.pickupDeadline !== undefined
            ? new Date(req.body.pickupDeadline)
            : donation.pickupDeadline;

        if (
            Number.isNaN(nextPickupDeadline.getTime()) ||
            nextPickupDeadline <= new Date()
        ) {
            return res.status(400).json({
                message: "Pickup deadline must be in the future."
            });
        }

        const allowedFields = [
            "foodName",
            "foodType",
            "quantity",
            "unit",
            "description",
            "area",
            "preparedAt",
            "pickupDeadline"
        ];

        const updates = {};
        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        const updatedDonation = await Donation.findOneAndUpdate(
            {
                _id: donation._id,
                donor: req.user._id,
                status: "available",
                pickupDeadline: { $gt: now }
            },
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedDonation) {
            const currentDonation = await Donation.findOne({
                _id: donation._id,
                donor: req.user._id
            });

            if (currentDonation?.status === "available" && currentDonation.pickupDeadline <= new Date()) {
                await Donation.updateOne(
                    {
                        _id: currentDonation._id,
                        status: "available",
                        pickupDeadline: { $lte: new Date() }
                    },
                    { $set: { status: "expired" } }
                );
            }

            return res.status(409).json({
                message: "The donation changed or expired while it was being updated. Refresh and try again."
            });
        }

        res.json({
            message: "Donation updated successfully!",
            donation: updatedDonation
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// DONOR: DELETE DONATION
router.delete("/:id", protect, allowRoles("donor"), async (req, res) => {
    try {
        const now = new Date();
        const donation = await Donation.findOneAndDelete({
            _id: req.params.id,
            donor: req.user._id,
            status: "available",
            pickupDeadline: { $gt: now }
        });

        if (!donation) {
            const currentDonation = await Donation.findOne({
                _id: req.params.id,
                donor: req.user._id
            });

            if (!currentDonation) {
                return res.status(404).json({ message: "Donation not found." });
            }

            if (currentDonation.status === "available" && currentDonation.pickupDeadline <= now) {
                await Donation.updateOne(
                    {
                        _id: currentDonation._id,
                        status: "available",
                        pickupDeadline: { $lte: now }
                    },
                    { $set: { status: "expired" } }
                );
            }

            return res.status(409).json({
                message: "Only unexpired available donations can be deleted."
            });
        }

        res.json({
            message: "Donation deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
