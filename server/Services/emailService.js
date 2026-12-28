"use strict";

const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

const verifyEmailConnection = async () => {
    try {
        await transporter.verify();
        console.log("✅ Gmail SMTP connection successful");
        return true;
    } catch (error) {
        console.error("❌ Gmail SMTP connection failed:");
        console.error(error.message);
        return false;
    }
};

const sendEmail = async ({ to, subject, text, html }) => {
    try {
        const info = await transporter.sendMail({
            from: `"DukaFasta" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            text,
            html,
        });

        console.log("✅ Email sent successfully");
        console.log("Message ID:", info.messageId);

        return {
            success: true,
            messageId: info.messageId,
        };
    } catch (error) {
        console.error("❌ Email sending failed:");
        console.error(error);

        return {
            success: false,
            error: error.message,
        };
    }
};

module.exports = {
    transporter,
    verifyEmailConnection,
    sendEmail,
};