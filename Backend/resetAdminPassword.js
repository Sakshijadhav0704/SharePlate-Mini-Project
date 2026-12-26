const dotenv = require("dotenv");
const path = require("path");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

dotenv.config({ path: path.join(__dirname, ".env") });

const ADMIN_EMAIL = "admin@shareplate.com";
const API_PORT = process.env.PORT?.trim() || "5000";
const API_BASE_URL = `http://127.0.0.1:${API_PORT}`;

const getSafeErrorCode = (error) => {
    const code = error?.code;
    if (typeof code === "number") return String(code);
    if (typeof code === "string" && /^[A-Z0-9_]+$/.test(code)) return code;
    return undefined;
};

const safeConnectionDetail = (error) => {
    const code = getSafeErrorCode(error);
    const type = typeof error?.name === "string" && /^[A-Za-z]+$/.test(error.name)
        ? error.name
        : "Error";
    return `${type}${code ? ` (code ${code})` : ""}`;
};

const safeFailure = (detail) => {
    const error = new Error();
    error.safeDetail = detail;
    return error;
};

const runDiagnostics = async () => {
    let databaseTarget;
    let databaseName;
    let connected = false;
    let failed = false;

    console.log("Diagnostic-only mode: no password or database records will be changed.");

    try {
        if (process.env.NODE_ENV === "test") {
            throw new Error("test mode is active");
        }

        const { resolveDatabaseTarget } = require("./config/databaseTarget");
        databaseTarget = resolveDatabaseTarget();
        const targetUrl = new URL(databaseTarget);
        databaseName = decodeURIComponent(targetUrl.pathname.replace(/^\/+|\/+$/g, "")) || "test";
        console.log(`MONGO_URI database name: ${databaseName}`);
    } catch (error) {
        failed = true;
        console.log(`MONGO_URI database name: FAILED (${safeConnectionDetail(error)}; URI suppressed)`);
        console.log("MongoDB connection: NOT CHECKED (database target unavailable).");
        console.log("Admin account lookup: NOT CHECKED (MongoDB unavailable).");
    }

    if (databaseTarget) {
        try {
            await mongoose.connect(databaseTarget);
            connected = true;
            const connectedDatabaseName = mongoose.connection.db.databaseName;
            databaseName = connectedDatabaseName || databaseName;
            console.log(`MongoDB connection: SUCCESS (database: ${databaseName}).`);
        } catch (error) {
            failed = true;
            console.log(`MongoDB connection: FAILED (${safeConnectionDetail(error)}; URI suppressed).`);
            console.log("Admin account lookup: NOT CHECKED (MongoDB unavailable).");
        }

        if (connected) {
            try {
                const admin = await User.findOne({
                    email: ADMIN_EMAIL,
                    role: "admin"
                }).select("_id").lean();
                console.log(`Admin account lookup: ${admin ? "FOUND" : "NOT FOUND"} (role: admin; database: ${databaseName}).`);
                if (!admin) failed = true;
            } catch (error) {
                failed = true;
                console.log(`Admin account lookup: FAILED (${safeConnectionDetail(error)}).`);
            }
        }
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: "{}"
        });
        if (response.status === 400) {
            console.log("Login API endpoint: REACHABLE (expected HTTP 400: diagnostic sends an empty body; login requires email and password; response body suppressed).");
        } else {
            console.log(`Login API endpoint: REACHABLE (HTTP ${response.status}; response body suppressed).`);
        }
    } catch (error) {
        failed = true;
        console.log(`Login API endpoint: NOT REACHABLE (${safeConnectionDetail(error)}).`);
    }

    if (connected) {
        try {
            await mongoose.disconnect();
            console.log("MongoDB disconnect: SUCCESS.");
        } catch (error) {
            failed = true;
            console.log(`MongoDB disconnect: FAILED (${safeConnectionDetail(error)}).`);
        }
    }

    if (failed) process.exitCode = 1;
};

const resetAdminPassword = async () => {
    let stage = "password input";
    let passwordUpdateSucceeded = false;
    let connected = false;
    let failure;
    let failureStage;
    const newPassword = process.env.ADMIN_RESET_PASSWORD;

    try {
        if (!newPassword || newPassword.length < 6) {
            throw safeFailure("ADMIN_RESET_PASSWORD was not received or is shorter than 6 characters.");
        }

        if (process.env.NODE_ENV === "test") {
            throw safeFailure("Refusing to reset an admin password in test mode.");
        }

        stage = "API preflight";
        let apiHealthResponse;
        try {
            apiHealthResponse = await fetch(`${API_BASE_URL}/`);
        } catch (error) {
            const code = getSafeErrorCode(error);
            throw safeFailure(`Could not reach the local API root${code ? ` (error code ${code})` : ""}.`);
        }
        if (!apiHealthResponse.ok) {
            throw safeFailure(`GET / returned HTTP ${apiHealthResponse.status}.`);
        }

        stage = "MongoDB target resolution";
        const { resolveDatabaseTarget } = require("./config/databaseTarget");
        const databaseTarget = resolveDatabaseTarget();

        stage = "MongoDB connection";
        await mongoose.connect(databaseTarget);
        connected = true;

        stage = "admin account lookup";
        const admin = await User.findOne({
            email: ADMIN_EMAIL,
            role: "admin"
        }).select("_id");

        if (!admin) {
            throw safeFailure("The existing admin account was not found; no account was changed.");
        }

        stage = "password hashing";
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        stage = "password update";
        const updateResult = await User.updateOne(
            { _id: admin._id, role: "admin" },
            { $set: { password: hashedPassword } },
            { timestamps: false, runValidators: true }
        );

        if (updateResult.matchedCount !== 1 || updateResult.modifiedCount !== 1) {
            throw safeFailure("The admin password update did not complete as expected.");
        }
        passwordUpdateSucceeded = true;

        stage = "login API verification";
        let loginResponse;
        try {
            loginResponse = await fetch(`${API_BASE_URL}/api/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: ADMIN_EMAIL, password: newPassword })
            });
        } catch (error) {
            const code = getSafeErrorCode(error);
            throw safeFailure(`Could not reach POST /api/auth/login${code ? ` (error code ${code})` : ""}.`);
        }

        let loginResult;
        try {
            loginResult = await loginResponse.json();
        } catch {
            throw safeFailure(`POST /api/auth/login returned HTTP ${loginResponse.status} with unreadable JSON.`);
        }

        if (
            !loginResponse.ok ||
            loginResult?.user?.role !== "admin" ||
            typeof loginResult?.token !== "string" ||
            loginResult.token.length === 0
        ) {
            throw safeFailure(`POST /api/auth/login verification failed with HTTP ${loginResponse.status}; response contents were suppressed.`);
        }

        console.log("Admin password reset and login API verification succeeded.");
    } catch (error) {
        failure = error;
        failureStage = stage;
    } finally {
        if (connected) {
            try {
                await mongoose.disconnect();
            } catch (error) {
                failure = error;
                failureStage = "MongoDB disconnect";
            }
        }
        delete process.env.ADMIN_RESET_PASSWORD;
    }

    if (failure) {
        const safeCode = getSafeErrorCode(failure);
        const safeType = typeof failure?.name === "string" && /^[A-Za-z]+$/.test(failure.name)
            ? failure.name
            : "Error";
        console.error(`Admin password reset failed at stage: ${failureStage}.`);
        console.error(`Safe detail: ${failure.safeDetail || "The operation failed; raw error details were suppressed."}`);
        console.error(`Error type: ${safeType}${safeCode ? `; code: ${safeCode}` : ""}.`);
        if (passwordUpdateSucceeded) {
            console.error("The password update succeeded before this failure; the password may already have changed.");
        }
        process.exitCode = 1;
    }
};

if (process.argv.includes("--diagnose-only")) {
    runDiagnostics().catch(() => {
        console.error("Diagnostic-only mode failed unexpectedly; sensitive details were suppressed.");
        process.exitCode = 1;
    });
} else {
resetAdminPassword().catch(() => {
    console.error("Admin password reset failed at stage: unexpected script error. Sensitive details were suppressed.");
    process.exitCode = 1;
});
}
