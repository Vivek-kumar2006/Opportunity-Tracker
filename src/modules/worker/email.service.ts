import 'dotenv/config';
import nodemailer, { Transporter } from 'nodemailer';

export type EmailEventType =
  | 'DEADLINE_REMINDER'
  | 'OPPORTUNITY_CREATED'
  | 'WELCOME'
  | 'TEST';

export interface DeadlineReminderData {
  title: string;
  deadline: string | Date;
  userName?: string;
  opportunityId?: string;
  type?: string;
  sourceLink?: string;
}

export interface OpportunityCreatedData {
  title: string;
  deadline: string | Date;
  userName?: string;
  type?: string;
  sourceLink?: string;
}

export interface WelcomeData {
  userName: string;
  email?: string;
}

export interface TestEmailData {
  message?: string;
  timestamp?: string;
}

export type EmailDataMap = {
  DEADLINE_REMINDER: DeadlineReminderData;
  OPPORTUNITY_CREATED: OpportunityCreatedData;
  WELCOME: WelcomeData;
  TEST: TestEmailData;
};

export interface EmailSendResult {
  success: boolean;
  messageId: string;
  previewUrl?: string | false;
  response?: string;
}

let cachedTransporter: Transporter | null = null;

/**
 * Escapes HTML special characters to prevent HTML injection in email templates.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Allows only http/https URLs in anchor href attributes.
 */
function sanitizeUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Creates and caches the Nodemailer transporter instance based on environment variables.
 * Automatically falls back to creating an Ethereal test account in development if credentials are not configured.
 */
export async function getTransporter(): Promise<Transporter> {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const host = process.env.EMAIL_HOST;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASSWORD;
  const port = Number(process.env.EMAIL_PORT) || (host?.includes('ethereal') ? 587 : 465);
  const secure = process.env.EMAIL_SECURE
    ? process.env.EMAIL_SECURE === 'true'
    : port === 465;

  if (host && user && pass) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === 'production',
      },
    });
  } else {
    console.warn('⚠️ [EmailService] SMTP credentials not fully configured. Creating a temporary Ethereal test account...');
    const testAccount = await nodemailer.createTestAccount();
    cachedTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    console.log(`ℹ️ [EmailService] Using temporary Ethereal account: ${testAccount.user}`);
  }

  return cachedTransporter;
}

/**
 * Resolves the default "From" address for outgoing emails.
 */
export function getFromAddress(): string {
  if (process.env.EMAIL_FROM) {
    return process.env.EMAIL_FROM;
  }
  const senderName = process.env.EMAIL_FROM_NAME || 'Opportunity Tracker';
  const senderEmail = process.env.EMAIL_USER || 'no-reply@opportunitytracker.local';
  return `"${senderName}" <${senderEmail}>`;
}

/**
 * Verifies that the mail server connection is active and credentials are valid.
 */
export async function verifyEmailConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const transporter = await getTransporter();
    await transporter.verify();
    return { success: true, message: 'SMTP server is ready to deliver messages' };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to connect to SMTP server';
    return { success: false, message };
  }
}

function formatDate(date: string | Date): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getDaysRemaining(deadline: string | Date): number {
  const diffTime = new Date(deadline).getTime() - Date.now();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Builds email subject, HTML layout, and plain text body for supported event types.
 */
function buildEmailTemplate(eventType: EmailEventType, data: unknown): { subject: string; html: string; text: string } {
  const brandName = 'Opportunity Tracker';
  const primaryColor = '#4f46e5';
  const warningColor = '#e11d48';
  const successColor = '#059669';

  switch (eventType) {
    case 'DEADLINE_REMINDER': {
      const { title, deadline, userName, type, sourceLink } = data as DeadlineReminderData;
      const formattedDate = formatDate(deadline);
      const daysLeft = getDaysRemaining(deadline);
      const urgencyText =
        daysLeft <= 0
          ? 'Deadline is today!'
          : daysLeft === 1
            ? 'Only 1 day left!'
            : `${daysLeft} days remaining`;

      const safeTitle = escapeHtml(title);
      const safeUserName = userName ? escapeHtml(userName) : '';
      const safeType = type ? escapeHtml(type) : '';
      const safeLink = sanitizeUrl(sourceLink);

      const subject = `⚠️ Reminder: Upcoming Deadline for ${title} (${urgencyText})`;

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${escapeHtml(subject)}</title>
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b;">
          <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);">
            <div style="background-color: ${primaryColor}; padding: 24px; text-align: center;">
              <h1 style="color: #ffffff; margin: 0; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">🎯 ${brandName}</h1>
            </div>
            <div style="padding: 32px 28px;">
              <div style="display: inline-block; background-color: #fff1f2; color: ${warningColor}; font-size: 12px; font-weight: 700; padding: 4px 12px; border-radius: 9999px; text-transform: uppercase; margin-bottom: 16px;">
                ⚠️ Deadline Approaching: ${escapeHtml(urgencyText)}
              </div>
              <h2 style="font-size: 22px; color: #0f172a; margin-top: 0; margin-bottom: 12px;">Don't miss out on this opportunity!</h2>
              <p style="font-size: 15px; line-height: 1.6; color: #475569; margin-bottom: 24px;">
                Hello${safeUserName ? ` ${safeUserName}` : ''}, this is an automated alert to remind you about the upcoming deadline for your tracked opportunity:
              </p>

              <div style="background-color: #f1f5f9; border-radius: 8px; padding: 20px; margin-bottom: 28px; border-left: 4px solid ${warningColor};">
                <p style="margin: 0 0 10px 0; font-size: 16px; font-weight: 600; color: #0f172a;">${safeTitle}</p>
                ${safeType ? `<p style="margin: 0 0 8px 0; font-size: 13px; color: #64748b;"><strong>Type:</strong> <span style="background: #e2e8f0; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">${safeType}</span></p>` : ''}
                <p style="margin: 0; font-size: 14px; color: #334155;"><strong>Due Date:</strong> ${escapeHtml(formattedDate)} (${escapeHtml(urgencyText)})</p>
              </div>

              ${safeLink ? `
                <div style="text-align: center; margin-bottom: 28px;">
                  <a href="${escapeHtml(safeLink)}" style="background-color: ${primaryColor}; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; display: inline-block;">
                    View &amp; Apply Now →
                  </a>
                </div>
              ` : ''}

              <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin-bottom: 0;">
                Make sure your application materials, resume, and answers are ready before the submission closes.
              </p>
            </div>
            <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 28px; text-align: center; font-size: 12px; color: #94a3b8;">
              <p style="margin: 0 0 4px 0;">You received this automated notification because you scheduled a 5-day warning alert.</p>
              <p style="margin: 0;">© ${new Date().getFullYear()} ${brandName}. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      const text = `
Reminder: Upcoming Deadline for ${title} (${urgencyText})

Hello${userName ? ` ${userName}` : ''},
This is an automated alert regarding your tracked opportunity:

Opportunity: ${title}
${type ? `Type: ${type}\n` : ''}Due Date: ${formattedDate} (${urgencyText})
${safeLink ? `Application Link: ${safeLink}\n` : ''}
Make sure your application is completed before the deadline!

--
Opportunity Tracker
      `.trim();

      return { subject, html, text };
    }

    case 'OPPORTUNITY_CREATED': {
      const { title, deadline, userName, type, sourceLink } = data as OpportunityCreatedData;
      const formattedDate = formatDate(deadline);
      const safeTitle = escapeHtml(title);
      const safeUserName = userName ? escapeHtml(userName) : '';
      const safeType = type ? escapeHtml(type) : '';
      const safeLink = sanitizeUrl(sourceLink);
      const subject = `📌 Opportunity Tracked: ${title}`;

      const html = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: sans-serif; background-color: #f8fafc; padding: 24px; color: #1e293b;">
          <div style="max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 28px;">
            <h2 style="color: ${primaryColor}; margin-top: 0;">Opportunity Successfully Tracked!</h2>
            <p>Hello${safeUserName ? ` ${safeUserName}` : ''},</p>
            <p>You have successfully added <strong>${safeTitle}</strong> to your tracker.</p>
            <div style="background: #f1f5f9; padding: 16px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 0 0 8px 0;"><strong>Deadline:</strong> ${escapeHtml(formattedDate)}</p>
              ${safeType ? `<p style="margin: 0 0 8px 0;"><strong>Category:</strong> ${safeType}</p>` : ''}
              ${safeLink ? `<p style="margin: 0;"><strong>Link:</strong> <a href="${escapeHtml(safeLink)}" style="color: ${primaryColor};">${escapeHtml(safeLink)}</a></p>` : ''}
            </div>
            <p style="font-size: 14px; color: #64748b;">We will automatically notify you 5 days before the deadline so you don't miss it.</p>
          </div>
        </body>
        </html>
      `;

      const text = `Opportunity Tracked: ${title}\nDeadline: ${formattedDate}\nWe will remind you 5 days before the deadline.`;
      return { subject, html, text };
    }

    case 'WELCOME': {
      const { userName } = data as WelcomeData;
      const safeUserName = escapeHtml(userName);
      const subject = `👋 Welcome to ${brandName}!`;

      const html = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: sans-serif; background-color: #f8fafc; padding: 24px; color: #1e293b;">
          <div style="max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 32px;">
            <h2 style="color: ${primaryColor}; margin-top: 0;">Welcome aboard, ${safeUserName}! 🚀</h2>
            <p style="font-size: 15px; line-height: 1.6; color: #475569;">
              Thank you for registering with ${brandName}. You can now track internships, hackathons, jobs, and scholarships with automated deadline reminders.
            </p>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 8px; margin: 24px 0;">
              <h3 style="margin-top: 0; font-size: 16px; color: #0f172a;">How it works:</h3>
              <ul style="margin: 0; padding-left: 20px; color: #475569; font-size: 14px; line-height: 1.8;">
                <li>Add opportunities you want to apply for</li>
                <li>Set deadlines and notes</li>
                <li>Receive automated email reminders 5 days before deadlines</li>
                <li>Update application statuses directly in your dashboard</li>
              </ul>
            </div>
            <p style="font-size: 14px; color: #64748b;">Happy hunting!</p>
          </div>
        </body>
        </html>
      `;

      const text = `Welcome to Opportunity Tracker, ${userName}!\n\nTrack your opportunities and receive automated 5-day warning alerts before deadlines.`;
      return { subject, html, text };
    }

    case 'TEST': {
      const testData = (data ?? {}) as TestEmailData;
      const rawMessage = testData.message || 'This is a test notification confirming email delivery.';
      const timestamp = testData.timestamp || new Date().toISOString();
      const subject = `🧪 Test Email from ${brandName}`;

      const html = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="utf-8"></head>
        <body style="font-family: sans-serif; background-color: #f8fafc; padding: 24px; color: #1e293b;">
          <div style="max-width: 500px; margin: 0 auto; background: #fff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 28px; text-align: center;">
            <div style="font-size: 36px; margin-bottom: 12px;">✅</div>
            <h2 style="color: ${successColor}; margin-top: 0;">Email Integration Verified!</h2>
            <p style="color: #475569; font-size: 15px;">${escapeHtml(rawMessage)}</p>
            <p style="font-size: 12px; color: #94a3b8; margin-top: 24px;">Sent at: ${escapeHtml(timestamp)}</p>
          </div>
        </body>
        </html>
      `;

      const text = `Test Email from ${brandName}\n\n${rawMessage}\nSent at: ${timestamp}`;
      return { subject, html, text };
    }
  }
}

/**
 * Dispatches an email to the specified recipient using Nodemailer.
 */
export async function sendEmail<T extends EmailEventType>(
  to: string,
  eventType: T,
  data: EmailDataMap[T]
): Promise<EmailSendResult> {
  if (!to || !to.includes('@')) {
    throw new Error(`Invalid recipient email address: "${to}"`);
  }

  const transporter = await getTransporter();
  const { subject, html, text } = buildEmailTemplate(eventType, data);
  const from = getFromAddress();

  const info = await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  if (previewUrl) {
    console.log(`📧 [Email Preview URL]: ${previewUrl}`);
  }

  return {
    success: true,
    messageId: info.messageId,
    previewUrl: previewUrl || undefined,
    response: info.response,
  };
}

/**
 * Convenience wrapper for sending deadline reminder emails.
 */
export async function sendDeadlineReminderEmail(
  to: string,
  data: DeadlineReminderData
): Promise<EmailSendResult> {
  return sendEmail(to, 'DEADLINE_REMINDER', data);
}

/**
 * Convenience wrapper for sending welcome emails.
 */
export async function sendWelcomeEmail(
  to: string,
  data: WelcomeData
): Promise<EmailSendResult> {
  return sendEmail(to, 'WELCOME', data);
}

/**
 * Convenience wrapper for sending opportunity created emails.
 */
export async function sendOpportunityCreatedEmail(
  to: string,
  data: OpportunityCreatedData
): Promise<EmailSendResult> {
  return sendEmail(to, 'OPPORTUNITY_CREATED', data);
}
