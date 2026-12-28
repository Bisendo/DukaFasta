
"use strict";

const nodemailer = require("nodemailer");
const dotenv = require("dotenv");
const path = require("path");

// =====================================================
// LOAD ENVIRONMENT VARIABLES
// =====================================================

dotenv.config({
    path: path.join(__dirname, "../.env"),
});

// =====================================================
// EMAIL CONFIGURATION
// =====================================================

const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;
const EMAIL_HOST = process.env.EMAIL_HOST || "smtp.gmail.com";
const EMAIL_PORT = Number(process.env.EMAIL_PORT || 587);
const EMAIL_SECURE = process.env.EMAIL_SECURE === "true";
const EMAIL_FROM = process.env.EMAIL_FROM || EMAIL_USER;

// =====================================================
// VALIDATE EMAIL CONFIGURATION
// =====================================================

if (!EMAIL_USER || !EMAIL_PASS) {
    console.error("❌ Email configuration missing!");

    if (!EMAIL_USER) {
        console.error("Missing EMAIL_USER");
    }

    if (!EMAIL_PASS) {
        console.error("Missing EMAIL_PASS");
    }
}

// =====================================================
// CREATE GMAIL SMTP TRANSPORTER
// =====================================================

const transporter = nodemailer.createTransport({
    host: EMAIL_HOST,
    port: EMAIL_PORT,
    secure: EMAIL_SECURE,

    auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS,
    },

    connectionTimeout: 20000,
    greetingTimeout: 20000,
    socketTimeout: 30000,

    tls: {
        rejectUnauthorized: true,
    },
});

// =====================================================
// VERIFY EMAIL CONNECTION
// =====================================================

const verifyEmailConnection = async () => {
    try {
        if (!EMAIL_USER || !EMAIL_PASS) {
            throw new Error(
                "EMAIL_USER or EMAIL_PASS is missing in .env"
            );
        }

        await transporter.verify();

        console.log("========================================");
        console.log("✅ GMAIL SMTP CONNECTION SUCCESSFUL");
        console.log("EMAIL:", EMAIL_USER);
        console.log("HOST:", EMAIL_HOST);
        console.log("PORT:", EMAIL_PORT);
        console.log("========================================");

        return true;

    } catch (error) {
        console.error("========================================");
        console.error("❌ GMAIL SMTP CONNECTION FAILED");
        console.error("ERROR:", error.message);
        console.error("CODE:", error.code || "UNKNOWN");
        console.error("========================================");

        return false;
    }
};

// =====================================================
// GENERAL SEND EMAIL FUNCTION
// =====================================================

const sendEmail = async ({
    to,
    subject,
    text,
    html,
}) => {
    try {
        if (!EMAIL_USER || !EMAIL_PASS) {
            throw new Error(
                "Email service is not configured."
            );
        }

        if (!to || !subject || (!text && !html)) {
            throw new Error(
                "Recipient, subject and email content are required."
            );
        }

        const info = await transporter.sendMail({
            from: {
                name: "DukaFasta",
                address: EMAIL_FROM,
            },

            to,
            subject,
            text,
            html,
        });

        console.log("========================================");
        console.log("✅ EMAIL SENT SUCCESSFULLY");
        console.log("TO:", to);
        console.log("MESSAGE ID:", info.messageId);
        console.log("========================================");

        return {
            success: true,
            messageId: info.messageId,
        };

    } catch (error) {
        console.error("========================================");
        console.error("❌ EMAIL SENDING FAILED");
        console.error("ERROR:", error.message);
        console.error("CODE:", error.code || "UNKNOWN");
        console.error("========================================");

        return {
            success: false,
            error: error.message,
            code: error.code || "EMAIL_ERROR",
        };
    }
};

// =====================================================
// SEND PASSWORD RESET OTP
// =====================================================

const sendOTPEmail = async (
    email,
    otp,
    firstName = "Customer"
) => {
    try {
        if (!email || !otp) {
            throw new Error(
                "Email and OTP are required."
            );
        }

        const safeName = String(firstName)
            .replace(/[<>&"']/g, "");

        const safeOTP = String(otp)
            .replace(/[<>&"']/g, "");

        const subject =
            "DukaFasta - Password Reset Verification";

        const text = `
Hello ${safeName},

Your DukaFasta password reset verification code is:

${safeOTP}

Use this code to verify your password reset request.

If you did not request this, please ignore this email.

DukaFasta Team
        `;

        const html = `
        <div style="
            font-family:Arial,sans-serif;
            max-width:550px;
            margin:auto;
            padding:25px;
            color:#333;
        ">

            <h2 style="color:#5b31ff;">
                DukaFasta
            </h2>

            <h3>Password Reset Verification</h3>

            <p>Hello ${safeName},</p>

            <p>
                Use the verification code below
                to continue resetting your password:
            </p>

            <div style="
                background:#f3f0ff;
                padding:20px;
                text-align:center;
                border-radius:10px;
            ">

                <h1 style="
                    letter-spacing:8px;
                    color:#5b31ff;
                ">
                    ${safeOTP}
                </h1>

            </div>

            <p>
                If you did not request a password reset,
                please ignore this email.
            </p>

            <p>
                Regards,<br/>
                <strong>DukaFasta Team</strong>
            </p>

        </div>
        `;

        return await sendEmail({
            to: email,
            subject,
            text,
            html,
        });

    } catch (error) {
        console.error(
            "❌ OTP email error:",
            error.message
        );

        return {
            success: false,
            error: error.message,
        };
    }
};

// =====================================================
// EXPORT EMAIL SERVICE
// =====================================================

module.exports = {
    transporter,
    verifyEmailConnection,
    sendEmail,
    sendOTPEmail,
};
