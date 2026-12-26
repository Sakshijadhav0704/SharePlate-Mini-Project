const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const normalEnvPath = path.join(__dirname, "..", ".env");

const normalizeTarget = (uri, requireDatabaseName = false) => {
    if (typeof uri !== "string" || uri.trim().length === 0) {
        throw new Error("A valid MongoDB connection target is required.");
    }

    try {
        const parsed = new URL(uri.trim());
        if (!["mongodb:", "mongodb+srv:"].includes(parsed.protocol)) {
            throw new Error();
        }

        const pathDatabaseName = decodeURIComponent(parsed.pathname.replace(/^\/+|\/+$/g, ""));
        const databaseName = pathDatabaseName || (requireDatabaseName ? "" : "test");
        const hosts = parsed.host
            .split(",")
            .map((host) => host.toLowerCase())
            .sort();

        if (!databaseName || hosts.length === 0 || hosts.some((host) => !host)) {
            throw new Error();
        }

        return `${parsed.protocol}//${hosts.join(",")}/${databaseName}`;
    } catch {
        throw new Error("MongoDB connection target is invalid or does not name a database.");
    }
};

const validateTestTarget = (testUri, protectedUris) => {
    const testTarget = normalizeTarget(testUri, true);

    if (!Array.isArray(protectedUris) || protectedUris.length === 0) {
        throw new Error("Protected database target could not be established; refusing test connection.");
    }

    const protectedTargets = protectedUris.map(normalizeTarget);
    if (protectedTargets.includes(testTarget)) {
        throw new Error("Test database target matches a protected database target; refusing connection.");
    }

    return testUri.trim();
};

const getProtectedNormalUris = (env) => {
    let normalFileEnv;

    try {
        normalFileEnv = dotenv.parse(fs.readFileSync(normalEnvPath));
    } catch {
        throw new Error("Protected database target could not be established; refusing test connection.");
    }

    const protectedUris = [normalFileEnv.MONGO_URI, env.MONGO_URI]
        .filter((uri) => typeof uri === "string" && uri.trim().length > 0);

    if (protectedUris.length === 0 || !normalFileEnv.MONGO_URI?.trim()) {
        throw new Error("Protected database target could not be established; refusing test connection.");
    }

    return protectedUris;
};

const resolveDatabaseTarget = (env = process.env) => {
    if (env.NODE_ENV === "test") {
        if (typeof env.TEST_MONGO_URI !== "string" || !env.TEST_MONGO_URI.trim()) {
            throw new Error("TEST_MONGO_URI is required in test mode.");
        }

        return validateTestTarget(
            env.TEST_MONGO_URI,
            getProtectedNormalUris(env)
        );
    }

    if (typeof env.MONGO_URI !== "string" || !env.MONGO_URI.trim()) {
        throw new Error("MONGO_URI is required.");
    }

    normalizeTarget(env.MONGO_URI);
    return env.MONGO_URI.trim();
};

module.exports = {
    normalizeTarget,
    resolveDatabaseTarget,
    validateTestTarget
};
