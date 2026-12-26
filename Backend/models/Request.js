
const mongoose = require("mongoose");

const requestSchema = new mongoose.Schema(
    {
        donation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Donation",
            required: true
        },

        ngo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        requestedQuantity: {
            type: Number,
            required: true,
            min: 1
        },

        matchScore: {
            type: Number,
            default: 0
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected", "completed"],
            default: "pending"
        },

        receiptConfirmed: {
            type: Boolean,
            default: false
        }

    },
    {
        timestamps: true
    }
);

// One request per NGO for each donation
requestSchema.index(
    { donation: 1, ngo: 1 },
    { unique: true }
);

module.exports = mongoose.model("Request", requestSchema);
