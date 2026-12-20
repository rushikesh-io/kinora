import nodemailer from 'nodemailer';

let transporter = null;

function smtpTransport() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

function sender() {
  return {
    name: process.env.EMAIL_FROM_NAME || 'Kinora',
    email: process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER || 'no-reply@kinora.local',
  };
}

function layout(title, body) {
  return `<!doctype html><html><body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b">
  <div style="max-width:560px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e4e4e7">
    <div style="background:#183024;color:#fff;padding:18px 24px;font-size:20px;font-weight:bold">Kinora</div>
    <div style="padding:24px"><h2 style="margin:0 0 12px;font-size:18px">${title}</h2>${body}</div>
    <div style="padding:14px 24px;font-size:12px;color:#71717a;border-top:1px solid #e4e4e7">You are receiving this because you have an account on Kinora. Manage notifications in your profile.</div>
  </div></body></html>`;
}

// Addresses that cannot exist (the seeded demo accounts and test users). Sending to them
// would only bounce and hurt the sender's reputation, so they are logged instead.
const UNDELIVERABLE = /\.(demo|test|example|invalid|local)$/i;

/**
 * Sends an email via Brevo's HTTP API, SMTP, or (when neither is configured) logs it.
 * Never throws: notification failures must not break bookings.
 */
export async function sendEmail({ to, subject, html }) {
  try {
    if (UNDELIVERABLE.test(to)) {
      console.log(`[email skipped: demo address] subject="${subject}"`);
      return;
    }
    const from = sender();
    const fullHtml = layout(subject, html);
    if (process.env.BREVO_API_KEY) {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: from, to: [{ email: to }], subject, htmlContent: fullHtml }),
      });
      if (!res.ok) throw new Error(`Brevo responded ${res.status}: ${await res.text()}`);
      return;
    }
    const smtp = smtpTransport();
    if (smtp) {
      await smtp.sendMail({ from: `"${from.name}" <${from.email}>`, to, subject, html: fullHtml });
      return;
    }
    console.log(`[email not configured] to=${to} subject="${subject}"`);
  } catch (err) {
    console.error('Email failed:', err.message);
  }
}

export async function sendSms({ to, body }) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: token, TWILIO_FROM_NUMBER: from } = process.env;
  try {
    if (!sid || !token || !from) {
      console.log(`[sms not configured] to=${to} body="${body}"`);
      return;
    }
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'content-type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: from, Body: body }),
    });
    if (!res.ok) throw new Error(`Twilio responded ${res.status}`);
  } catch (err) {
    console.error('SMS failed:', err.message);
  }
}

/** Sends a message through the channels the user opted into. */
export function notifyUser(user, { subject, html, sms }) {
  const prefs = user.preferences || {};
  const jobs = [];
  if (prefs.notifyEmail !== false) jobs.push(sendEmail({ to: user.email, subject, html }));
  if (prefs.notifySms && user.phone && sms) jobs.push(sendSms({ to: user.phone, body: sms }));
  return Promise.allSettled(jobs);
}
