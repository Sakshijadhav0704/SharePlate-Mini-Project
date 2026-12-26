
const mongoose = require("mongoose");

const connectDB = async (databaseTarget) => {
    if (typeof databaseTarget !== "string" || !databaseTarget.trim()) {
        throw new Error("A validated database target is required.");
    }

    try {
        await mongoose.connect(databaseTarget);
        console.log("MongoDB Connected Successfully!");
    } catch (error) {
        console.error("MongoDB connection failed.");
        throw error;
    }
};

module.exports = connectDB;
