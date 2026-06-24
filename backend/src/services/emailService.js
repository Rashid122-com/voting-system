const nodemailer = require("nodemailer");
const prisma = require("../config/prisma");

function getRequiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const smtpHost = getRequiredEnv("SMTP_HOST");
const smtpUser = getRequiredEnv("SMTP_USER");
const smtpPass = getRequiredEnv("SMTP_PASS");
const emailFrom = getRequiredEnv("EMAIL_FROM");
const smtpPort = Number(process.env.SMTP_PORT) || 587;
const smtpSecure = process.env.SMTP_SECURE
  ? process.env.SMTP_SECURE.toLowerCase() === "true"
  : smtpPort === 465;

const transporter = nodemailer.createTransport({
  host: smtpHost,
  port: smtpPort,
  secure: smtpSecure,
  auth: {
    user: smtpUser,
    pass: smtpPass,
  },
});

/**
 * Sends an email and records a Notification row regardless of outcome,
 * so failed sends are visible and retryable (FR11.7).
 */
async function sendEmail({ userId, to, subject, html, type }) {
  const text = html.replace(/<[^>]+>/g, "").replace(/[\s\n]+/g, " ").trim();
  let status = "SENT";
  try {
    await transporter.sendMail({
      from: emailFrom,
      to,
      subject,
      text,
      html,
    });
  } catch (err) {
    status = "FAILED";
    const error = new Error(`Failed to send email to ${to}: ${err.message}`);
    error.status = 502;
    await prisma.notification.create({
      data: {
        userId,
        type,
        subject,
        bodyPreview: text.slice(0, 200),
        status,
        sentAt: null,
      },
    });
    throw error;
  }


// FR11.6 — verification emails contain only the OTP/token, never a link
// that bypasses the actual verification step.
async function sendVerificationEmail({ userId, to, otp }) {
  await sendEmail({
    userId,
    to,
    type: "VERIFICATION",
    subject: "Verify your university email",
    html: `
      <p>Use the code below to verify your account for the Institutional Voting System.</p>
      <h2 style="letter-spacing:4px;">${otp}</h2>
      <p>This code expires in ${process.env.VERIFICATION_TOKEN_EXPIRY_MIN || 15} minutes.</p>
      <p>If you didn't request this, you can ignore this email.</p>
    `,
  });
}

// FR11.2 - candidates get a result email either way; rejection always
// includes the reason the admin gave.
async function sendNominationResultEmail({ userId, to, approved, positionTitle, rejectionReason }) {
  const subject = approved
    ? `You're approved as a candidate for ${positionTitle}`
    : `Update on your nomination for ${positionTitle}`;

  const html = approved
    ? `
      <p>Good news — your nomination for <strong>${positionTitle}</strong> has been approved.</p>
      <p>You'll appear on the ballot once voting opens.</p>
    `
    : `
      <p>Your nomination for <strong>${positionTitle}</strong> was not approved.</p>
      <p><strong>Reason:</strong> ${rejectionReason}</p>
    `;

  await sendEmail({ userId, to, type: "NOMINATION_RESULT", subject, html });
}

async function sendStepUpCodeEmail({ userId, to, otp, purpose }) {
  await sendEmail({
    userId,
    to,
    type: "VERIFICATION",
    subject: "Confirmation code for a sensitive action",
    html: `
      <p>You requested to confirm a sensitive action (${purpose.replace(/_/g, " ")}).</p>
      <h2 style="letter-spacing:4px;">${otp}</h2>
      <p>This code expires in 10 minutes. If you didn't request this, you can ignore this email.</p>
    `,
  });
}

async function sendResultsPublishedEmail({ userId, to, electionTitle }) {
  await sendEmail({
    userId,
    to,
    type: "RESULTS_PUBLISHED",
    subject: `Results are out: ${electionTitle}`,
    html: `
      <p>Results for <strong>${electionTitle}</strong> have been published.</p>
      <p>Log in to the voting system to view them.</p>
    `,
  });
}

module.exports = { sendEmail, sendVerificationEmail, sendNominationResultEmail, sendStepUpCodeEmail, sendResultsPublishedEmail };

