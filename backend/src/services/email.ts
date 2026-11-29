const MAILJET_API_URL = 'https://api.mailjet.com/v3.1/send';

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(
  apiKey: string,
  secretKey: string,
  senderEmail: string,
  options: SendEmailOptions,
): Promise<void> {
  const credentials = btoa(`${apiKey}:${secretKey}`);

  const response = await fetch(MAILJET_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      Messages: [
        {
          From: { Email: senderEmail, Name: 'Kimchigoose' },
          To: [{ Email: options.to }],
          Subject: options.subject,
          HTMLPart: options.html,
        },
      ],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Mailjet API error (${response.status}): ${body}`);
  }
}

export function sendVerificationEmail(
  apiKey: string,
  secretKey: string,
  senderEmail: string,
  to: string,
  token: string,
  verifyBaseUrl: string,
): Promise<void> {
  const verifyUrl = `${verifyBaseUrl}/auth/verify-email?token=${token}`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px; color: #1a1a1a;">
  <h2 style="margin: 0 0 8px;">Verify your email</h2>
  <p style="color: #555; line-height: 1.5;">
    Thanks for signing up for Kimchigoose AI Translator. Please verify your email address to start using translation features.
  </p>
  <a href="${verifyUrl}" style="display: inline-block; margin: 24px 0; padding: 12px 32px; background: #2563eb; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 600;">
    Verify Email
  </a>
  <p style="color: #888; font-size: 13px; line-height: 1.5;">
    If the button doesn't work, copy and paste this link:<br>
    <a href="${verifyUrl}" style="color: #2563eb; word-break: break-all;">${verifyUrl}</a>
  </p>
  <p style="color: #888; font-size: 13px;">This link expires in 24 hours.</p>
</body>
</html>`.trim();

  return sendEmail(apiKey, secretKey, senderEmail, {
    to,
    subject: 'Verify your email — Kimchigoose',
    html,
  });
}
