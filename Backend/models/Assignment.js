
const mongoose = require("mongoose");

const assignmentSchema = new mongoose.Schema({
    request: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Request",
        required: true,
        unique: true
    },

    volunteer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    pickupStatus: {
        type: String,
        enum: ["pending", "picked_up"],
        default: "pending"
    },

    deliveryStatus: {
        type: String,
        enum: ["pending", "delivered"],
        default: "pending"
    },

    pickedUpAt: {
        type: Date,
        default: null
    },

    deliveredAt: {
        type: Date,
        default: null
    }

}, { timestamps: true });

module.exports = mongoose.model("Assignment", assignmentSchema);
