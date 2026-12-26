
const mongoose = require("mongoose");

const donationSchema = new mongoose.Schema(
    {
        donor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        foodName: {
            type: String,
            required: true,
            trim: true
        },

        foodType: {
            type: String,
            enum: ["Vegetarian", "Non-Vegetarian", "Vegan"],
            required: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 1
        },

        unit: {
            type: String,
            enum: ["Meals", "Kg", "Packets"],
            required: true
        },

        description: {
            type: String,
            default: ""
        },

        area: {
            type: String,
            required: true
        },

        preparedAt: {
            type: Date,
            required: true
        },

        pickupDeadline: {
            type: Date,
            required: true
        },

        status: {
            type: String,
            enum: ["available", "requested", "approved", "completed", "expired"],
            default: "available"
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Donation", donationSchema);
