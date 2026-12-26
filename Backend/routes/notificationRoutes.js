const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { protect, allowRoles } = require("../middleware/auth");

const router = express.Router();
const safeFields = "type title message request donation assignment readAt createdAt";

router.get("/", protect, allowRoles("ngo", "donor", "volunteer"), async (req, res) => {
    try {
        const [notifications, unreadCount] = await Promise.all([
            Notification.find({ recipient: req.user._id })
                .select(safeFields)
                .sort({ createdAt: -1 })
                .lean(),
            Notification.countDocuments({ recipient: req.user._id, readAt: null })
        ]);

        return res.json({ notifications, unreadCount });
    } catch (error) {
        console.error("Notification list query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load notifications." });
    }
});

router.get("/unread-count", protect, allowRoles("ngo", "donor", "volunteer"), async (req, res) => {
    try {
        const unreadCount = await Notification.countDocuments({
            recipient: req.user._id,
            readAt: null
        });
        return res.json({ unreadCount });
    } catch (error) {
        console.error("Unread notification count query failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to load the unread notification count." });
    }
});

router.patch("/read-all", protect, allowRoles("ngo", "donor", "volunteer"), async (req, res) => {
    try {
        const result = await Notification.updateMany(
            { recipient: req.user._id, readAt: null },
            { $set: { readAt: new Date() } }
        );
        return res.json({ message: "Notifications marked as read.", updatedCount: result.modifiedCount });
    } catch (error) {
        console.error("Mark all notifications as read failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to mark notifications as read." });
    }
});

router.patch("/:notificationId/read", protect, allowRoles("ngo", "donor", "volunteer"), async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.notificationId)) {
        return res.status(400).json({ message: "Invalid notification ID." });
    }

    try {
        let notification = await Notification.findOneAndUpdate(
            { _id: req.params.notificationId, recipient: req.user._id, readAt: null },
            { $set: { readAt: new Date() } },
            { new: true }
        ).select(safeFields).lean();

        if (!notification) {
            notification = await Notification.findOne({
                _id: req.params.notificationId,
                recipient: req.user._id
            }).select(safeFields).lean();
        }

        if (!notification) {
            return res.status(404).json({ message: "Notification not found." });
        }

        return res.json({ message: "Notification marked as read.", notification });
    } catch (error) {
        console.error("Mark notification as read failed.", {
            errorName: error.name,
            errorCode: error.code
        });
        return res.status(500).json({ message: "Unable to update the notification." });
    }
});

module.exports = router;
