const dotenv = require("dotenv");
const path = require("path");
const mongoose = require("mongoose");
const User = require("./models/User");

const inheritedJwtSecret = process.env.JWT_SECRET;
const isTestMode = process.env.NODE_ENV === "test";
dotenv.config({
    path: path.join(__dirname, isTestMode ? ".env.test" : ".env")
});

const { validateEnv } = require("./config/env");
const { resolveDatabaseTarget } = require("./config/databaseTarget");

const createAdmin = async () => {
    const requiredVariables = [
        isTestMode ? "TEST_MONGO_URI" : "MONGO_URI",
        "ADMIN_EMAIL",
        "ADMIN_PASSWORD"
    ];
    const missingVariables = requiredVariables.filter(
        (name) => !process.env[name]?.trim()
    );

    if (missingVariables.length > 0) {
        console.error(
            `Missing required environment variables: ${missingVariables.join(", ")}`
        );
        process.exitCode = 1;
        return;
    }

    const adminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (adminPassword.length < 6) {
        console.error(
            "ADMIN_PASSWORD must be at least 6 characters to meet the User model requirement."
        );
        process.exitCode = 1;
        return;
    }

    let connected = false;

    try {
        if (isTestMode) {
            validateEnv(process.env, {
                protectedJwtSecrets: [inheritedJwtSecret]
            });
        }

        const databaseTarget = resolveDatabaseTarget();
        await mongoose.connect(databaseTarget);
        connected = true;

        const accountWithEmail = await User.findOne({ email: adminEmail });

        if (accountWithEmail) {
            if (accountWithEmail.role === "admin") {
                console.log(
                    "An admin with the configured email already exists. No account was changed."
                );
            } else {
                console.error(
                    "The configured admin email belongs to a non-admin account. No account was changed."
                );
                process.exitCode = 1;
            }

            return;
        }

        const existingAdmin = await User.findOne({ role: "admin" });

        if (existingAdmin) {
            console.log(
                "An admin account already exists. No account was changed."
            );
            return;
        }

        const admin = new User({
            name: "SharePlate Admin",
            email: adminEmail,
            password: adminPassword,
            phone: "9999999999",
            role: "admin",
            area: "Thane",
            isVerified: true
        });

        await admin.save();

        console.log("Admin account created successfully.");
    } catch (error) {
        if (error.code === 11000) {
            console.error(
                "An account with the configured email already exists. No account was changed."
            );
        } else {
            console.error(
                "Admin setup failed. Check the backend configuration and database connectivity."
            );
        }

        process.exitCode = 1;
    } finally {
        if (connected) {
            try {
                await mongoose.disconnect();
            } catch {
                console.error("Database disconnect failed.");
                process.exitCode = 1;
            }
        }
    }
};

createAdmin();
