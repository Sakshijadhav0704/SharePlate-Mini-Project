const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const isBlank = (value) =>
    typeof value !== "string" || value.trim().length === 0;

const validateEnv = (env = process.env, options = {}) => {
    const errors = [];
    const isTestMode = env.NODE_ENV === "test";

    const requiredNames = isTestMode
        ? ["TEST_MONGO_URI", "JWT_SECRET", "CLIENT_URL"]
        : ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"];

    for (const name of requiredNames) {
        if (isBlank(env[name])) {
            errors.push(`${name} is required.`);
        }
    }

    const mongoUri = (isTestMode ? env.TEST_MONGO_URI : env.MONGO_URI)?.trim();

    if (
        mongoUri &&
        !/^mongodb(?:\+srv)?:\/\//i.test(mongoUri)
    ) {
        errors.push(`${isTestMode ? "TEST_MONGO_URI" : "MONGO_URI"} must use a MongoDB URI scheme.`);
    }

    const jwtSecret = env.JWT_SECRET;

    if (jwtSecret && jwtSecret.trim().length < 32) {
        errors.push("JWT_SECRET must be at least 32 characters.");
    }

    if (isTestMode && jwtSecret) {
        try {
            const normalEnvPath = path.join(__dirname, "..", ".env");
            const normalEnv = dotenv.parse(fs.readFileSync(normalEnvPath));
            const protectedSecrets = [
                normalEnv.JWT_SECRET,
                ...(options.protectedJwtSecrets || [])
            ].filter((secret) => typeof secret === "string" && secret.length > 0);

            if (
                !normalEnv.JWT_SECRET ||
                protectedSecrets.some((secret) => secret === jwtSecret)
            ) {
                errors.push("Test mode requires a JWT_SECRET distinct from the normal environment secret.");
            }
        } catch {
            errors.push("The normal JWT_SECRET could not be verified; refusing test configuration.");
        }
    }

    if (
        jwtSecret &&
        /^(replace-with-|your-|example|placeholder)/i.test(
            jwtSecret.trim()
        )
    ) {
        errors.push("JWT_SECRET must not be an example placeholder.");
    }

    let clientUrl;

    if (!isBlank(env.CLIENT_URL)) {
        try {
            const parsedUrl = new URL(env.CLIENT_URL.trim());

            const isHttpOrigin =
                parsedUrl.protocol === "http:" ||
                parsedUrl.protocol === "https:";

            const isOriginOnly =
                parsedUrl.pathname === "/" &&
                !parsedUrl.search &&
                !parsedUrl.hash &&
                !parsedUrl.username &&
                !parsedUrl.password;

            if (!isHttpOrigin || !isOriginOnly) {
                errors.push(
                    "CLIENT_URL must be an http(s) origin without a path."
                );
            } else {
                clientUrl = parsedUrl.origin;
            }
        } catch {
            errors.push("CLIENT_URL must be a valid http(s) origin.");
        }
    }

    const portText = env.PORT?.trim();
    const port = portText ? Number(portText) : 5000;

    if (
        !Number.isInteger(port) ||
        port < 1 ||
        port > 65535
    ) {
        errors.push("PORT must be an integer from 1 to 65535.");
    }

    if (errors.length > 0) {
        throw new Error(
            `Invalid backend environment configuration:\n- ${errors.join("\n- ")}`
        );
    }

    return {
        mongoUri,
        jwtSecret,
        clientUrl,
        port
    };
};

module.exports = { validateEnv };
