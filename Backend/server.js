const dotenv = require("dotenv");
const path = require("path");

const inheritedJwtSecret = process.env.JWT_SECRET;
const isTestMode = process.env.NODE_ENV === "test";
dotenv.config({
    path: path.join(__dirname, isTestMode ? ".env.test" : ".env")
});

const { validateEnv } = require("./config/env");
const { resolveDatabaseTarget } = require("./config/databaseTarget");

let config;
let databaseTarget;

try {
    config = validateEnv(process.env, {
        protectedJwtSecrets: [inheritedJwtSecret]
    });
    databaseTarget = resolveDatabaseTarget();
} catch (error) {
    console.error(error.message);
    process.exit(1);
}

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const donationRoutes = require("./routes/donationRoutes");
const requestRoutes = require("./routes/requestRoutes");
const adminRoutes = require("./routes/adminRoutes");
const volunteerRoutes = require("./routes/volunteerRoutes");
const profileRoutes = require("./routes/profileRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const app = express();

app.use(cors({
    origin: config.clientUrl
}));

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/donations", donationRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/volunteers", volunteerRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/", (req, res) => {
    res.send("Welcome to SharePlate API!");
});

const startServer = async () => {
    try {
        await connectDB(databaseTarget);

        app.listen(config.port, () => {
            console.log(`Server running on port ${config.port}`);
        });
    } catch {
        console.error("Server startup failed. Check backend configuration and database connectivity.");
        process.exit(1);
    }
};

startServer();
