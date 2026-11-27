const nodemailer = require("nodemailer");

async function sendPasswordResetEmail(email, resetUrl) {
  const configured = process.env.SMTP_HOST && process.env.SMTP_FROM;

  if (!configured) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP_HOST and SMTP_FROM must be configured in production");
    }
    return false;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Reset your Blog Platform password",
    text: `Use this link to reset your password. It expires in 30 minutes: ${resetUrl}`,
    html: `<p>Use this link to reset your password. It expires in 30 minutes:</p><p><a href="${resetUrl}">Reset password</a></p>`
  });

  return true;
}

module.exports = { sendPasswordResetEmail };
