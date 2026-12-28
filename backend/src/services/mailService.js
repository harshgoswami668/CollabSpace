import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function verifyEmailTransport() {
  await transporter.verify();
  console.log("Gmail SMTP connected");
}

export async function sendInvitationEmail(
  email,
  token,
  organizationName = "your organization"
) {
  const appUrl = process.env.APP_URL;

  if (!appUrl) {
    throw new Error("APP_URL is not configured");
  }

  const inviteLink = `${appUrl}/invite/${token}`;
  const safeOrganizationName = escapeHtml(organizationName);

  return transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: `Invitation to join ${organizationName} on CollabSpace`,
    html: `
      <h2>You've been invited!</h2>
      <p>You have been invited to join ${safeOrganizationName} on CollabSpace.</p>
      <p><a href="${inviteLink}">Accept invitation</a></p>
      <p>If the button doesn't work, use this link:</p>
      <p>${inviteLink}</p>
    `,
  });
}