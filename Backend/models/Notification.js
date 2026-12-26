const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        recipient: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },
        type: {
            type: String,
            enum: [
                "request_approved",
                "request_rejected",
                "request_closed",
            "donation_requested",
                "volunteer_claimed",
                "volunteer_picked_up",
                "delivery_completed",
            "receipt_confirmed",
                "ngo_verified",
                "ngo_rejected"
            ],
            required: true
        },
        title: { type: String, required: true, trim: true },
        message: { type: String, required: true, trim: true },
        request: { type: mongoose.Schema.Types.ObjectId, ref: "Request", default: null },
        donation: { type: mongoose.Schema.Types.ObjectId, ref: "Donation", default: null },
        assignment: { type: mongoose.Schema.Types.ObjectId, ref: "Assignment", default: null },
        readAt: { type: Date, default: null },
        eventKey: { type: String, required: true, unique: true, trim: true }
    },
    { timestamps: true }
);

notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, readAt: 1 });

notificationSchema.statics.createOnce = function (notification, options = {}) {
    return this.updateOne(
        { eventKey: notification.eventKey },
        { $setOnInsert: notification },
        { upsert: true, runValidators: true, ...options }
    );
};

module.exports = mongoose.model("Notification", notificationSchema);
