import { formatDate, isValidHttpUrl } from '../src/lib/types.ts';

export type EmailProviderName = 'resend' | 'sendgrid';

export interface EmailSendResult {
  ok: boolean;
  provider: EmailProviderName | 'unconfigured';
  messageId: string | null;
  error: string | null;
}

export function getEmailProviderConfig(): {
  configured: boolean;
  provider: EmailProviderName | 'unconfigured';
  fromAddress: string;
  apiKey: string;
} {
  const preferred = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const sendgridKey = (process.env.SENDGRID_API_KEY || '').trim();
  const fromAddress = (process.env.EMAIL_FROM || '').trim();

  if (preferred === 'sendgrid' && sendgridKey && fromAddress) {
    return { configured: true, provider: 'sendgrid', fromAddress, apiKey: sendgridKey };
  }
  if (preferred === 'resend' && resendKey && fromAddress) {
    return { configured: true, provider: 'resend', fromAddress, apiKey: resendKey };
  }
  if (resendKey && fromAddress) {
    return { configured: true, provider: 'resend', fromAddress, apiKey: resendKey };
  }
  if (sendgridKey && fromAddress) {
    return { configured: true, provider: 'sendgrid', fromAddress, apiKey: sendgridKey };
  }

  const detectedProvider: EmailProviderName | 'unconfigured' =
    preferred === 'sendgrid' ? 'sendgrid' : preferred === 'resend' ? 'resend' : 'unconfigured';
  return { configured: false, provider: detectedProvider, fromAddress, apiKey: '' };
}

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(url: string): string {
  if (!url || !isValidHttpUrl(url)) return '';
  return escapeHtml(url);
}

function getAppLoginUrl(): string {
  const base = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (base && isValidHttpUrl(base)) {
    return base;
  }
  return 'http://localhost:3000';
}

interface DecisionEmailParams {
  studentName: string;
  scholarshipName: string;
  decisionStatus: 'Approved' | 'Rejected';
  statusDateIso: string;
  officialPortalUrl: string;
  triggerSource: 'admin_authorized' | 'student_official_portal';
}

function renderEmailShell({
  preheader,
  accentColor,
  heading,
  statusLabel,
  bodyHtml,
  loginUrl,
  officialUrl,
}: {
  preheader: string;
  accentColor: string;
  heading: string;
  statusLabel: string;
  bodyHtml: string;
  loginUrl: string;
  officialUrl: string;
}): string {
  const safeLogin = safeHref(loginUrl);
  const safeOfficial = safeHref(officialUrl);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(heading)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F4F0E6;font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:#24332D;">
    <span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</span>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F0E6;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #DDD5C4;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background-color:#145C45;padding:24px 32px;color:#FFFFFF;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td>
                      <span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;border-radius:8px;background-color:#F4F0E6;color:#145C45;font-weight:700;font-size:15px;vertical-align:middle;margin-right:10px;">S</span>
                      <span style="font-size:19px;font-weight:600;letter-spacing:-0.01em;vertical-align:middle;">Scholora</span>
                    </td>
                    <td align="right" style="font-size:12px;color:#D6B66A;font-weight:600;">
                      ${escapeHtml(statusLabel)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="height:4px;background-color:${accentColor};"></td>
            </tr>
            <tr>
              <td style="padding:32px;">
                ${bodyHtml}
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:26px;">
                  <tr>
                    ${
                      safeOfficial
                        ? `<td style="padding-right:12px;padding-bottom:8px;">
                            <a href="${safeOfficial}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#145C45;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:10px;">Visit Official Portal</a>
                          </td>`
                        : ''
                    }
                    ${
                      safeLogin
                        ? `<td style="padding-bottom:8px;">
                            <a href="${safeLogin}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#F4F0E6;color:#145C45;border:1px solid #145C45;text-decoration:none;font-size:14px;font-weight:600;padding:11px 22px;border-radius:10px;">Log in to Scholora</a>
                          </td>`
                        : ''
                    }
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="background-color:#FAF8F3;border-top:1px solid #E3DCCD;padding:20px 32px;font-size:12px;line-height:1.5;color:#52645C;">
                <p style="margin:0 0 6px 0;"><strong>Your Dreams, Our Opportunities.</strong></p>
                <p style="margin:0;">This message was sent only because a confirmed application status was recorded in Scholora. It is separate from Scholora's eligibility guidance. Manage optional email alerts anytime in your Notification Preferences inside Scholora.</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function buildDecisionEmail(params: DecisionEmailParams): {
  subject: string;
  html: string;
  text: string;
} {
  const formattedDate = formatDate(params.statusDateIso);
  const loginUrl = getAppLoginUrl();
  const sourceLabel =
    params.triggerSource === 'admin_authorized'
      ? 'Authorized Reviewer Update'
      : 'Updated Based on Official Portal';

  if (params.decisionStatus === 'Rejected') {
    const subject = `Scholarship Application Update: Rejected — ${params.scholarshipName}`;
    const bodyHtml = `
      <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#24332D;">Application Status Update</h1>
      <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#52645C;">
        Dear <strong style="color:#24332D;">${escapeHtml(params.studentName)}</strong>,
      </p>
      <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#52645C;">
        Your tracked scholarship application has been updated to <strong style="color:#8C3B32;">Rejected</strong>.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF8F3;border:1px solid #E3DCCD;border-radius:12px;margin-bottom:20px;">
        <tr>
          <td style="padding:16px 20px;font-size:14px;line-height:1.7;">
            <p style="margin:0;"><strong style="color:#24332D;">Student Name:</strong> ${escapeHtml(params.studentName)}</p>
            <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Scholarship Name:</strong> ${escapeHtml(params.scholarshipName)}</p>
            <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Application Status:</strong> <span style="color:#8C3B32;font-weight:700;">Rejected</span></p>
            <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Status Update Date:</strong> ${escapeHtml(formattedDate)}</p>
            <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Update Source:</strong> ${escapeHtml(sourceLabel)}</p>
          </td>
        </tr>
      </table>
      <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#24332D;">
        Please check the official scholarship portal for the exact rejection reason, verification remarks, or any available appeal/correction window.
      </p>
      <p style="margin:0;font-size:14px;line-height:1.6;color:#52645C;">
        You can also log in to Scholora to review other verified scholarships that match your profile.
      </p>`;

    const text = [
      `Dear ${params.studentName},`,
      '',
      `Your scholarship application status has been updated to: Rejected.`,
      `Scholarship Name: ${params.scholarshipName}`,
      `Status Update Date: ${formattedDate}`,
      `Update Source: ${sourceLabel}`,
      '',
      `Please check the official scholarship portal for the exact rejection reason and next steps.`,
      params.officialPortalUrl && isValidHttpUrl(params.officialPortalUrl)
        ? `Official Portal: ${params.officialPortalUrl}`
        : '',
      `Log in to Scholora: ${loginUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    return {
      subject,
      html: renderEmailShell({
        preheader: `Status update for ${params.scholarshipName}: Rejected`,
        accentColor: '#8C3B32',
        heading: subject,
        statusLabel: 'Status: Rejected',
        bodyHtml,
        loginUrl,
        officialUrl: params.officialPortalUrl,
      }),
      text,
    };
  }

  // Approved email
  const subject = `Congratulations! Application Approved — ${params.scholarshipName}`;
  const bodyHtml = `
    <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;color:#145C45;">Your Application Is Approved</h1>
    <p style="margin:0 0 18px 0;font-size:15px;line-height:1.6;color:#52645C;">
      Dear <strong style="color:#24332D;">${escapeHtml(params.studentName)}</strong>,
    </p>
    <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#52645C;">
      Your tracked scholarship application has been updated to <strong style="color:#145C45;">Approved</strong>.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#EDF5F1;border:1px solid #C3DEC9;border-radius:12px;margin-bottom:20px;">
      <tr>
        <td style="padding:16px 20px;font-size:14px;line-height:1.7;">
          <p style="margin:0;"><strong style="color:#24332D;">Student Name:</strong> ${escapeHtml(params.studentName)}</p>
          <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Scholarship Name:</strong> ${escapeHtml(params.scholarshipName)}</p>
          <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Application Status:</strong> <span style="color:#145C45;font-weight:700;">Approved</span></p>
          <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Status Update Date:</strong> ${escapeHtml(formattedDate)}</p>
          <p style="margin:4px 0 0 0;"><strong style="color:#24332D;">Update Source:</strong> ${escapeHtml(sourceLabel)}</p>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#24332D;">
      Please check the official scholarship portal for further details including award letters, Aadhaar-seeded bank disbursement timelines, and renewal requirements.
    </p>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#52645C;">
      Log in to Scholora anytime to keep your documents and scholarship history organized.
    </p>`;

  const text = [
    `Dear ${params.studentName},`,
    '',
    `Your scholarship application status has been updated to: Approved.`,
    `Scholarship Name: ${params.scholarshipName}`,
    `Status Update Date: ${formattedDate}`,
    `Update Source: ${sourceLabel}`,
    '',
    `Please check the official scholarship portal for further details, award letters, and disbursement instructions.`,
    params.officialPortalUrl && isValidHttpUrl(params.officialPortalUrl)
      ? `Official Portal: ${params.officialPortalUrl}`
      : '',
    `Log in to Scholora: ${loginUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    subject,
    html: renderEmailShell({
      preheader: `Status update for ${params.scholarshipName}: Approved`,
      accentColor: '#D6B66A',
      heading: subject,
      statusLabel: 'Status: Approved',
      bodyHtml,
      loginUrl,
      officialUrl: params.officialPortalUrl,
    }),
    text,
  };
}

export async function sendTransactionalEmail(payload: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const cfg = getEmailProviderConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      provider: cfg.provider,
      messageId: null,
      error:
        'Email service is not configured on the server yet. Set RESEND_API_KEY (or SENDGRID_API_KEY) and EMAIL_FROM in server environment variables, then click Retry.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    if (cfg.provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.fromAddress,
          to: [payload.to],
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        }),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as
        | { id?: string; message?: string; name?: string }
        | null;

      if (!res.ok) {
        return {
          ok: false,
          provider: 'resend',
          messageId: null,
          error: data?.message || `Resend returned HTTP ${res.status}.`,
        };
      }
      return {
        ok: true,
        provider: 'resend',
        messageId: data?.id || null,
        error: null,
      };
    }

    // SendGrid v3 Mail Send API
    const fromMatch = cfg.fromAddress.match(/^(.*?)<([^>]+)>$/);
    const fromObj = fromMatch
      ? { name: fromMatch[1].trim(), email: fromMatch[2].trim() }
      : { email: cfg.fromAddress };

    const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: payload.to }] }],
        from: fromObj,
        subject: payload.subject,
        content: [
          { type: 'text/plain', value: payload.text },
          { type: 'text/html', value: payload.html },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      return {
        ok: false,
        provider: 'sendgrid',
        messageId: null,
        error: bodyText.slice(0, 240) || `SendGrid returned HTTP ${res.status}.`,
      };
    }

    return {
      ok: true,
      provider: 'sendgrid',
      messageId: res.headers.get('x-message-id') || null,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      provider: cfg.provider,
      messageId: null,
      error:
        err instanceof Error
          ? err.name === 'AbortError'
            ? 'Email provider request timed out after 10 seconds.'
            : err.message
          : 'Unexpected email delivery error.',
    };
  } finally {
    clearTimeout(timer);
  }
}
