
"use strict";

const express = require("express");
const router = express.Router();

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const path = require("path");
const dotenv = require("dotenv");
const crypto = require("crypto");

// =====================================================
// ENVIRONMENT
// =====================================================

const envPath = path.join(__dirname, "../.env");

const envResult = dotenv.config({
    path: envPath,
    override: true
});

if (envResult.error) {
    console.warn("Could not load .env:", envResult.error.message);
} else {
    console.log("Environment loaded:", envPath);
}

const JWT_SECRET = process.env.JWT_SECRET;

// =====================================================
// DATABASE
// =====================================================

const { User } = require("../models");

// =====================================================
// EMAIL SERVICE
// =====================================================

let EmailService = null;

try {
    EmailService = require("../Services/emailService");

    console.log("EmailService loaded.");
    console.log(
        "sendOTPEmail:",
        typeof EmailService.sendOTPEmail
    );
} catch (error) {
    console.error("EmailService error:", error.message);
}

// =====================================================
// HELPERS
// =====================================================

function cleanString(value) {
    if (value === undefined || value === null) {
        return "";
    }

    return String(value).trim();
}

function cleanEmail(value) {
    return cleanString(value).toLowerCase();
}

function hashValue(value) {
    return crypto
        .createHash("sha256")
        .update(value)
        .digest("hex");
}

function generateResetToken() {
    return crypto.randomBytes(32).toString("hex");
}

function safeCompareHash(value, storedHash) {
    if (
        typeof value !== "string" ||
        typeof storedHash !== "string" ||
        !/^[a-f0-9]{64}$/i.test(storedHash)
    ) {
        return false;
    }

    const submittedHash = Buffer.from(hashValue(value), "hex");
    const savedHash = Buffer.from(storedHash, "hex");

    return (
        submittedHash.length === savedHash.length &&
        crypto.timingSafeEqual(submittedHash, savedHash)
    );
}

function emailAvailable(functionName) {
    return (
        EmailService &&
        typeof EmailService[functionName] === "function"
    );
}

function sendServerError(res, message) {
    return res.status(500).json({
        success: false,
        message
    });
}

// =====================================================
// EMAIL STATUS
// GET /users/email-status
// =====================================================

router.get("/email-status", async (req, res) => {
    try {
        if (!EmailService) {
            return res.status(500).json({
                success: false,
                emailService: {
                    loaded: false,
                    status: {
                        configured: false,
                        errors: ["Email service could not be loaded."]
                    }
                }
            });
        }

        const status =
            typeof EmailService.getStatus === "function"
                ? EmailService.getStatus()
                : null;

        const connection =
            typeof EmailService.verifyConnection === "function"
                ? await EmailService.verifyConnection()
                : {
                    success: false,
                    error: "verifyConnection() is unavailable."
                };

        const configuration =
            typeof EmailService.getConfiguration === "function"
                ? EmailService.getConfiguration()
                : null;

        return res.status(200).json({
            success: true,
            emailService: {
                loaded: true,
                status,
                connection,
                configuration
            }
        });
    } catch (error) {
        console.error("Email status error:", error);

        return sendServerError(
            res,
            error.message || "Unable to check email service."
        );
    }
});

// =====================================================
// TEST EMAIL
// POST /users/test-email
// =====================================================

router.post("/test-email", async (req, res) => {
    try {
        const email = cleanEmail(req.body.email);

        if (!email) {
            return res.status(400).json({
                success: false,
                error: "Email is required."
            });
        }

        if (!emailAvailable("testEmailConfiguration")) {
            return res.status(500).json({
                success: false,
                error: "Email test function is unavailable."
            });
        }

        const result =
            await EmailService.testEmailConfiguration(email);

        if (!result || result.success !== true) {
            return res.status(500).json({
                success: false,
                error: result?.error || "Email sending failed."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Test email sent successfully.",
            emailSent: true,
            emailMessageId: result.messageId || null
        });
    } catch (error) {
        console.error("Test email error:", error);

        return sendServerError(
            res,
            error.message || "Test email failed."
        );
    }
});

// =====================================================
// LOGIN
// POST /users/login
// =====================================================

router.post("/login", async (req, res) => {
    try {
        const email = cleanEmail(req.body.email);
        const password = cleanString(req.body.password);

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                error: "Email and password are required."
            });
        }

        const user = await User.findOne({
            where: { email }
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                error: "Invalid email or password."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                error: "Invalid email or password."
            });
        }

        if (!JWT_SECRET) {
            return sendServerError(
                res,
                "JWT_SECRET is not configured."
            );
        }

        const token = jwt.sign(
            {
                id: user.id,
                role: user.role,
                email: user.email,
                firstName: user.firstName
            },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: {
                id: user.id,
                role: user.role,
                email: user.email,
                firstName: user.firstName,
                lastName: user.lastName,
                phoneNumber: user.phoneNumber,
                ownerId: user.ownerId
            }
        });
    } catch (error) {
        console.error("Login error:", error);

        return sendServerError(
            res,
            "Internal server error."
        );
    }
});

// =====================================================
// CREATE OWNER
// POST /users/owner
// =====================================================

router.post("/owner", async (req, res) => {
    try {
        const firstName = cleanString(req.body.firstName);
        const lastName = cleanString(req.body.lastName);
        const email = cleanEmail(req.body.email);
        const phoneNumber = cleanString(req.body.phoneNumber);
        const password = cleanString(req.body.password);

        if (
            !firstName ||
            !lastName ||
            !email ||
            !phoneNumber ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                error: "All fields are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                error: "Password must be at least 6 characters."
            });
        }

        const existingUser = await User.findOne({
            where: { email }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                error: "Email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const owner = await User.create({
            firstName,
            lastName,
            email,
            phoneNumber,
            password: hashedPassword,
            role: "owner"
        });

        if (emailAvailable("sendWelcomeEmail")) {
            setImmediate(async () => {
                try {
                    const result =
                        await EmailService.sendWelcomeEmail(owner);

                    if (!result?.success) {
                        console.error(
                            "Welcome email failed:",
                            result?.error
                        );
                    }
                } catch (error) {
                    console.error(
                        "Welcome email error:",
                        error.message
                    );
                }
            });
        }

        return res.status(201).json({
            success: true,
            message: "Owner created successfully.",
            emailSent: "processing",
            owner: {
                id: owner.id,
                firstName: owner.firstName,
                lastName: owner.lastName,
                email: owner.email,
                phoneNumber: owner.phoneNumber,
                role: owner.role,
                createdAt: owner.createdAt
            }
        });
    } catch (error) {
        console.error("Owner creation error:", error);

        return sendServerError(
            res,
            error.message || "Failed to create owner."
        );
    }
});

// =====================================================
// CREATE SHOPKEEPER
// POST /users/shopkeeper/:ownerId
// =====================================================

router.post("/shopkeeper/:ownerId", async (req, res) => {
    try {
        const firstName = cleanString(req.body.firstName);
        const lastName = cleanString(req.body.lastName);
        const email = cleanEmail(req.body.email);
        const phoneNumber = cleanString(req.body.phoneNumber);
        const password = cleanString(req.body.password);
        const ownerId = cleanString(req.params.ownerId);

        if (
            !firstName ||
            !lastName ||
            !email ||
            !phoneNumber ||
            !password ||
            !ownerId
        ) {
            return res.status(400).json({
                success: false,
                error: "All fields are required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                error: "Password must be at least 6 characters."
            });
        }

        const owner = await User.findByPk(ownerId);

        if (!owner || owner.role !== "owner") {
            return res.status(404).json({
                success: false,
                error: "Valid owner not found."
            });
        }

        const existingUser = await User.findOne({
            where: { email }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                error: "Email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const shopkeeper = await User.create({
            firstName,
            lastName,
            email,
            phoneNumber,
            password: hashedPassword,
            role: "shopkeeper",
            ownerId: owner.id
        });

        let emailSent = false;
        let emailError = null;

        if (emailAvailable("sendShopkeeperCredentials")) {
            try {
                const ownerName =
                    `${owner.firstName || ""} ${owner.lastName || ""}`.trim();

                const result =
                    await EmailService.sendShopkeeperCredentials(
                        {
                            id: shopkeeper.id,
                            firstName: shopkeeper.firstName,
                            lastName: shopkeeper.lastName,
                            email: shopkeeper.email,
                            phoneNumber: shopkeeper.phoneNumber,
                            role: shopkeeper.role
                        },
                        password,
                        ownerName || "DukaFasta Administrator"
                    );

                emailSent = result?.success === true;
                emailError = emailSent
                    ? null
                    : result?.error || "Email sending failed.";
            } catch (error) {
                emailError = error.message;
            }
        } else {
            emailError = "Email service is unavailable.";
        }

        return res.status(201).json({
            success: true,
            message: emailSent
                ? "Shopkeeper created and credentials emailed."
                : "Shopkeeper created, but email sending failed.",
            emailSent,
            emailError,
            shopkeeper: {
                id: shopkeeper.id,
                firstName: shopkeeper.firstName,
                lastName: shopkeeper.lastName,
                email: shopkeeper.email,
                phoneNumber: shopkeeper.phoneNumber,
                role: shopkeeper.role,
                ownerId: shopkeeper.ownerId,
                createdAt: shopkeeper.createdAt
            }
        });
    } catch (error) {
        console.error("Shopkeeper creation error:", error);

        return sendServerError(
            res,
            error.message || "Failed to create shopkeeper."
        );
    }
});

// =====================================================
// GET SHOPKEEPERS
// GET /users/shopkeepers/:ownerId
// =====================================================

router.get("/shopkeepers/:ownerId", async (req, res) => {
    try {
        const shopkeepers = await User.findAll({
            where: {
                role: "shopkeeper",
                ownerId: req.params.ownerId
            },
            attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
                "phoneNumber",
                "role",
                "ownerId",
                "status", // IMPORTANT: return database status

                "createdAt"
            ],
            order: [["createdAt", "DESC"]]
        });

        return res.status(200).json({
            success: true,
            shopkeepers
        });
    } catch (error) {
        console.error("Fetch shopkeepers error:", error);

        return sendServerError(
            res,
            "Failed to fetch shopkeepers."
        );
    }
});
// =====================================================
// UPDATE SHOPKEEPER STATUS
// PATCH /users/shopkeeper/:id/status
// =====================================================

router.patch("/shopkeeper/:id/status", async (req, res) => {
    try {
        // Verify authentication
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        const token = authHeader.split(" ")[1];

        if (!JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server authentication is not configured."
            });
        }

        const decoded = jwt.verify(token, JWT_SECRET);

        // Only owners can change shopkeeper status
        if (decoded.role !== "owner") {
            return res.status(403).json({
                success: false,
                message: "Only owners can update shopkeeper status."
            });
        }

        const shopkeeperId = Number(req.params.id);
        const status = cleanString(req.body.status).toLowerCase();

        if (!Number.isInteger(shopkeeperId) || shopkeeperId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid shopkeeper ID."
            });
        }

        if (!["active", "inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or inactive."
            });
        }

        // Ensure the shopkeeper belongs to the logged-in owner
        const shopkeeper = await User.findOne({
            where: {
                id: shopkeeperId,
                role: "shopkeeper",
                ownerId: decoded.id
            }
        });

        if (!shopkeeper) {
            return res.status(404).json({
                success: false,
                message: "Shopkeeper not found under your account."
            });
        }

        await shopkeeper.update({ status });

        return res.status(200).json({
            success: true,
            message: `Shopkeeper ${status} successfully.`,
            shopkeeper: {
                id: shopkeeper.id,
                firstName: shopkeeper.firstName,
                lastName: shopkeeper.lastName,
                email: shopkeeper.email,
                status: shopkeeper.status
            }
        });

    } catch (error) {
        console.error("Update shopkeeper status error:", error);

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid or expired authentication token."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update shopkeeper status."
        });
    }
});

// =====================================================
// SEND OTP
// POST /users/send-otp
// =====================================================

router.post("/send-otp", async (req, res) => {
    try {
        const email = cleanEmail(req.body.email);

        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Please enter your email address."
            });
        }

        if (!emailAvailable("sendOTPEmail")) {
            return res.status(500).json({
                success: false,
                message: "OTP email service is unavailable."
            });
        }

        const user = await User.findOne({
            where: { email }
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "No account found with this email address."
            });
        }

        // Generate a cryptographically secure six-digit OTP.
        const otp = crypto.randomInt(100000, 1000000).toString();

        // Save the hash BEFORE sending the email.
        await user.update({
            resetOtpHash: hashValue(otp),
            resetOtpExpires: new Date(Date.now() + 5 * 60 * 1000),
            resetOtpAttempts: 0,
            resetTokenHash: null,
            resetTokenExpires: null
        });

        let result;

        try {
            result = await EmailService.sendOTPEmail(
                email,
                otp,
                user.firstName
            );
        } catch (emailError) {
            console.error("OTP email error:", emailError);

            await user.update({
                resetOtpHash: null,
                resetOtpExpires: null,
                resetOtpAttempts: 0
            });

            return res.status(500).json({
                success: false,
                message: "Unable to send OTP email."
            });
        }

        if (!result || result.success !== true) {
            await user.update({
                resetOtpHash: null,
                resetOtpExpires: null,
                resetOtpAttempts: 0
            });

            return res.status(500).json({
                success: false,
                message: result?.error || "Failed to send OTP."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Verification code sent successfully."
        });
    } catch (error) {
        console.error("SEND OTP ERROR:", error);

        return sendServerError(
            res,
            "Unable to send verification code."
        );
    }
});

// =====================================================
// VERIFY OTP
// POST /users/verify-otp
// =====================================================

router.post("/verify-otp", async (req, res) => {
    try {
        const email = cleanEmail(req.body.email);
        const otp = cleanString(req.body.otp);

        if (!email || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid six-digit verification code."
            });
        }

        const user = await User.findOne({
            where: { email }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Invalid verification request."
            });
        }

        if (!user.resetOtpHash || !user.resetOtpExpires) {
            return res.status(400).json({
                success: false,
                message: "No active verification code. Request a new code."
            });
        }

        if (new Date(user.resetOtpExpires).getTime() <= Date.now()) {
            await user.update({
                resetOtpHash: null,
                resetOtpExpires: null,
                resetOtpAttempts: 0
            });

            return res.status(400).json({
                success: false,
                message: "Verification code expired. Request a new one."
            });
        }

        const attempts = Number(user.resetOtpAttempts || 0);

        if (attempts >= 5) {
            await user.update({
                resetOtpHash: null,
                resetOtpExpires: null,
                resetOtpAttempts: 0
            });

            return res.status(429).json({
                success: false,
                message: "Too many incorrect attempts. Request a new code."
            });
        }

        if (!safeCompareHash(otp, user.resetOtpHash)) {
            const nextAttempts = attempts + 1;

            await user.update({
                resetOtpAttempts: nextAttempts
            });

            return res.status(400).json({
                success: false,
                message: "Incorrect verification code.",
                attemptsRemaining: Math.max(0, 5 - nextAttempts)
            });
        }

        // OTP is correct. Issue a one-time reset token.
        const resetToken = generateResetToken();

        await user.update({
            resetOtpHash: null,
            resetOtpExpires: null,
            resetOtpAttempts: 0,
            resetTokenHash: hashValue(resetToken),
            resetTokenExpires: new Date(Date.now() + 10 * 60 * 1000)
        });

        return res.status(200).json({
            success: true,
            message: "OTP verified successfully.",
            resetToken
        });
    } catch (error) {
        console.error("VERIFY OTP ERROR:", error);

        return sendServerError(
            res,
            "Unable to verify OTP."
        );
    }
});

// =====================================================
// RESET PASSWORD
// POST /users/reset-password
// =====================================================

router.post("/reset-password", async (req, res) => {
    try {
        const email = cleanEmail(req.body.email);
        const resetToken = cleanString(req.body.resetToken);
        const newPassword = cleanString(req.body.newPassword);

        if (!email || !resetToken || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Email, reset token and new password are required."
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        const user = await User.findOne({
            where: { email }
        });

        if (
            !user ||
            !user.resetTokenHash ||
            !user.resetTokenExpires
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid or expired password reset session."
            });
        }

        if (new Date(user.resetTokenExpires).getTime() <= Date.now()) {
            await user.update({
                resetTokenHash: null,
                resetTokenExpires: null
            });

            return res.status(400).json({
                success: false,
                message: "Reset session expired. Verify your email again."
            });
        }

        if (!safeCompareHash(resetToken, user.resetTokenHash)) {
            return res.status(400).json({
                success: false,
                message: "Invalid password reset token."
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Consume the token when changing the password.
        await user.update({
            password: hashedPassword,
            resetOtpHash: null,
            resetOtpExpires: null,
            resetOtpAttempts: 0,
            resetTokenHash: null,
            resetTokenExpires: null
        });

        if (emailAvailable("sendPasswordResetConfirmation")) {
            setImmediate(async () => {
                try {
                    const result =
                        await EmailService.sendPasswordResetConfirmation(
                            email,
                            user.firstName
                        );

                    if (!result?.success) {
                        console.error(
                            "Password confirmation email failed:",
                            result?.error
                        );
                    }
                } catch (error) {
                    console.error(
                        "Password confirmation email error:",
                        error.message
                    );
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: "Password reset successfully."
        });
    } catch (error) {
        console.error("RESET PASSWORD ERROR:", error);

        return sendServerError(
            res,
            "Failed to reset password."
        );
    }
});

// =====================================================
// GET USER
// GET /users/:id
// Keep this route after specific GET routes.
// =====================================================

router.get("/:id", async (req, res) => {
    try {
        const id = cleanString(req.params.id);

        const user = await User.findByPk(id, {
            attributes: [
                "id",
                "firstName",
                "lastName",
                "email",
                "phoneNumber",
                "role",
                "ownerId",
                "createdAt"
            ]
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                error: "User not found."
            });
        }

        return res.status(200).json({
            success: true,
            user
        });
    } catch (error) {
        console.error("Fetch user error:", error);

        return sendServerError(
            res,
            "Failed to fetch user."
        );
    }
});

// =====================================================
// EXPORT
// =====================================================

module.exports = router;
