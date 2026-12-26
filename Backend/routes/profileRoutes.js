const express = require("express");
const User = require("../models/User");
const { protect, allowRoles } = require("../middleware/auth");

const router = express.Router();
const profileFields = ["name", "phone", "area"];
const safeProfileFields = "name email phone area role isVerified";

const toSafeProfile = (user) => ({
    name: user.name,
    email: user.email,
    phone: user.phone,
    area: user.area,
    role: user.role,
    ...(user.role === "ngo" ? { isVerified: user.isVerified } : {})
});

router.get("/me", protect, allowRoles("ngo", "donor", "volunteer"), async (req, res) => {
    const roleLabel = req.user.role === "ngo" ? "NGO" : req.user.role === "donor" ? "Donor" : "Volunteer";
    try {
        const user = await User.findOne({
            _id: req.user._id,
            role: req.user.role
        }).select(safeProfileFields);

        if (!user) {
            return res.status(404).json({ message: `${roleLabel} profile not found.` });
        }

        return res.json({ user: toSafeProfile(user) });
    } catch {
        return res.status(500).json({ message: `Unable to load the ${roleLabel.toLowerCase()} profile.` });
    }
});

router.put("/me", protect, allowRoles("ngo", "donor", "volunteer"), async (req, res) => {
    const roleLabel = req.user.role === "ngo" ? "NGO" : req.user.role === "donor" ? "Donor" : "Volunteer";
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({ message: "Profile details must be provided as an object." });
    }

    if (Object.keys(body).some((field) => !profileFields.includes(field))) {
        return res.status(400).json({ message: "Only name, phone, and area can be updated." });
    }

    const updates = {};
    for (const field of profileFields) {
        if (typeof body[field] !== "string" || !body[field].trim()) {
            return res.status(400).json({ message: "Name, phone, and area are required." });
        }
        updates[field] = body[field].trim();
    }

    try {
        const user = await User.findOneAndUpdate(
            { _id: req.user._id, role: req.user.role },
            { $set: updates },
            { new: true, runValidators: true }
        ).select(safeProfileFields);

        if (!user) {
            return res.status(404).json({ message: `${roleLabel} profile not found.` });
        }

        return res.json({
            message: `${roleLabel} profile updated successfully.`,
            user: toSafeProfile(user)
        });
    } catch {
        return res.status(500).json({ message: `Unable to update the ${roleLabel.toLowerCase()} profile.` });
    }
});

module.exports = router;
