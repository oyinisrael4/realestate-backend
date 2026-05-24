const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.EMAIL_HOST,
  port:   parseInt(process.env.EMAIL_PORT) || 587,
  secure: process.env.EMAIL_SECURE === 'true',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Send an email.
 * @param {object} options  { to, subject, html, text }
 */
async function sendEmail({ to, subject, html, text }) {
  const info = await transporter.sendMail({
    from: `"Real Estate Portfolio" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
    text,
  });
  return info;
}

/**
 * Notify admin about a new contact form submission.
 */
async function sendContactNotification(submission) {
  const { name, email, phone, subject, message, property_id } = submission;
  await sendEmail({
    to: process.env.ADMIN_EMAIL,
    subject: `📩 New Contact: ${subject || 'General Enquiry'} from ${name}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;">
        <h2 style="color:#1a3c5e;">New Contact Form Submission</h2>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:8px;font-weight:bold;width:120px;">Name</td><td>${name}</td></tr>
          <tr style="background:#f5f5f5;"><td style="padding:8px;font-weight:bold;">Email</td><td><a href="mailto:${email}">${email}</a></td></tr>
          <tr><td style="padding:8px;font-weight:bold;">Phone</td><td>${phone || 'Not provided'}</td></tr>
          <tr style="background:#f5f5f5;"><td style="padding:8px;font-weight:bold;">Subject</td><td>${subject || 'N/A'}</td></tr>
          ${property_id ? `<tr><td style="padding:8px;font-weight:bold;">Property</td><td>${property_id}</td></tr>` : ''}
        </table>
        <h3 style="color:#1a3c5e;">Message</h3>
        <p style="background:#f9f9f9;padding:16px;border-left:4px solid #1a3c5e;">${message}</p>
        <p style="color:#999;font-size:12px;">Sent via Real Estate Portfolio contact form</p>
      </div>`,
  });
}

module.exports = { sendEmail, sendContactNotification };
