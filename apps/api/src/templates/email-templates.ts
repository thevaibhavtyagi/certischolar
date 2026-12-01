import type { UserRole } from '@certischolar/shared';

interface EmailTemplateOutput {
  subject: string;
  htmlContent: string;
  textContent: string;
}

interface LayoutOptions {
  preheader: string;
  badgeText: string;
  heading: string;
  leadParagraph: string;
  ctaLabel: string;
  ctaUrl: string;
  fallbackUrl: string;
  expiryHighlight: string;
  detailsRows?: Array<{ label: string; value: string }>;
  securityInstructions: string[];
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRoleLabel(role: UserRole | string): string {
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Renders responsive, table-structured HTML email matching CertiScholar's
 * charcoal (#18181B), warm orange (#E27335), and white editorial palette.
 */
function renderBrandedEmailLayout(opts: LayoutOptions): { htmlContent: string; textContent: string } {
  const detailsBlockHtml =
    opts.detailsRows && opts.detailsRows.length > 0
      ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 20px 0; border: 1px solid #e4e4e7; border-radius: 8px; background-color: #fafafa; border-collapse: separate;">
          ${opts.detailsRows
            .map(
              (row, index) => `
            <tr>
              <td style="padding: 10px 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12px; color: #71717a; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; width: 36%; ${
                index > 0 ? 'border-top: 1px solid #e4e4e7;' : ''
              }">
                ${escapeHtml(row.label)}
              </td>
              <td style="padding: 10px 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px; color: #18181b; font-weight: 600; ${
                index > 0 ? 'border-top: 1px solid #e4e4e7;' : ''
              }">
                ${escapeHtml(row.value)}
              </td>
            </tr>`
            )
            .join('')}
        </table>`
      : '';

  const securityItemsHtml = opts.securityInstructions
    .map(
      (line) => `
        <tr>
          <td valign="top" style="padding: 3px 8px 3px 0; color: #e27335; font-size: 13px; line-height: 1.5;">&#8226;</td>
          <td style="padding: 3px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 12.5px; line-height: 1.55; color: #52525b;">
            ${escapeHtml(line)}
          </td>
        </tr>`
    )
    .join('');

  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f4f5; -webkit-font-smoothing: antialiased; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="display: none; max-height: 0; overflow: hidden; mso-hide: all;">
    ${escapeHtml(opts.preheader)}
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f5; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; background-color: #ffffff; border: 1px solid #e4e4e7; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgba(24, 24, 27, 0.06);">
          <!-- Top Charcoal Brand Bar -->
          <tr>
            <td style="background-color: #18181b; padding: 22px 28px; border-bottom: 3px solid #e27335;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td valign="middle" style="padding-right: 10px;">
                          <table role="presentation" cellpadding="0" cellspacing="0" style="width: 28px; height: 28px; border: 2px solid #ffffff; border-radius: 6px; background-color: #27272a;">
                            <tr>
                              <td align="center" valign="middle">
                                <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: #e27335;"></span>
                              </td>
                            </tr>
                          </table>
                        </td>
                        <td valign="middle">
                          <span style="font-family: Georgia, 'Times New Roman', serif; font-size: 21px; font-weight: 600; color: #ffffff; letter-spacing: -0.01em;">
                            CertiScholar
                          </span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display: inline-block; padding: 4px 10px; border-radius: 999px; background-color: #27272a; border: 1px solid #3f3f46; font-family: 'Courier New', Courier, monospace; font-size: 10px; font-weight: 700; color: #ea8b54; letter-spacing: 0.06em; text-transform: uppercase;">
                      ${escapeHtml(opts.badgeText)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding: 32px 28px 24px 28px;">
              <h1 style="margin: 0 0 12px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 24px; line-height: 1.25; font-weight: 600; color: #18181b;">
                ${escapeHtml(opts.heading)}
              </h1>
              <p style="margin: 0 0 20px 0; font-size: 14.5px; line-height: 1.6; color: #3f3f46;">
                ${escapeHtml(opts.leadParagraph)}
              </p>

              ${detailsBlockHtml}

              <!-- Prominent Action Button -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 24px 0;">
                <tr>
                  <td align="left">
                    <a
                      href="${escapeHtml(opts.ctaUrl)}"
                      target="_blank"
                      rel="noopener noreferrer"
                      style="display: inline-block; background-color: #e27335; color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14.5px; font-weight: 600; text-decoration: none; padding: 13px 26px; border-radius: 8px; border: 1px solid #d46528;"
                    >
                      ${escapeHtml(opts.ctaLabel)}
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Expiration Notice -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 18px 0; background-color: #fff7ed; border: 1px solid #fed7aa; border-radius: 8px;">
                <tr>
                  <td style="padding: 12px 14px; font-size: 13px; line-height: 1.5; color: #9a3412;">
                    <strong style="color: #7c2d12;">Expiration Notice:</strong> ${escapeHtml(opts.expiryHighlight)}
                  </td>
                </tr>
              </table>

              <!-- Fallback URL Box (rendered cleanly as selectable monospace text to resist click-rewrites) -->
              <div style="margin: 20px 0; padding: 14px; background-color: #f4f4f5; border: 1px solid #e4e4e7; border-radius: 8px;">
                <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #71717a; margin-bottom: 6px;">
                  Direct Link (Copy &amp; Paste Into Browser)
                </div>
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 12px; line-height: 1.5; color: #18181b; word-break: break-all;">
                  ${escapeHtml(opts.fallbackUrl)}
                </div>
              </div>

              <!-- Security Instructions -->
              <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid #e4e4e7;">
                <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #18181b; margin-bottom: 8px;">
                  Security Guidance
                </div>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${securityItemsHtml}
                </table>
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #fafafa; padding: 18px 28px; border-top: 1px solid #e4e4e7;">
              <p style="margin: 0 0 6px 0; font-size: 11.5px; line-height: 1.5; color: #71717a;">
                Automated security message from <strong style="color: #18181b;">CertiScholar</strong> &mdash; Every decision, traceable to the page.
              </p>
              <p style="margin: 0; font-size: 11px; line-height: 1.5; color: #a1a1aa;">
                Replies to this automated notification are not monitored.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const detailsText =
    opts.detailsRows && opts.detailsRows.length > 0
      ? `\n${opts.detailsRows.map((r) => `- ${r.label}: ${r.value}`).join('\n')}\n`
      : '';

  const textContent = [
    `CertiScholar — ${opts.heading}`,
    '',
    opts.leadParagraph,
    detailsText,
    `${opts.ctaLabel}: ${opts.fallbackUrl}`,
    '',
    `Expiration: ${opts.expiryHighlight}`,
    '',
    'Security Guidance:',
    ...opts.securityInstructions.map((s) => `* ${s}`),
    '',
    'Automated message from CertiScholar.',
  ]
    .filter(Boolean)
    .join('\n');

  return { htmlContent, textContent };
}

export function buildPasswordResetEmail(params: {
  recipientName?: string;
  resetUrl: string;
  expiryMinutes?: number;
}): EmailTemplateOutput {
  const greetingName = params.recipientName?.trim() ? ` ${params.recipientName.trim()}` : '';
  const minutes = params.expiryMinutes ?? 15;

  const { htmlContent, textContent } = renderBrandedEmailLayout({
    preheader: `Reset your CertiScholar password. This single-use link expires in ${minutes} minutes.`,
    badgeText: 'Account Security',
    heading: 'Reset your password',
    leadParagraph: `Hello${greetingName}, we received a request to reset the password for your CertiScholar account. Click the button below to choose a new password.`,
    ctaLabel: 'Reset Password',
    ctaUrl: params.resetUrl,
    fallbackUrl: params.resetUrl,
    expiryHighlight: `For your protection, this single-use reset link expires in ${minutes} minutes.`,
    securityInstructions: [
      'This link can only be used once and invalidates all active sessions when completed.',
      'If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.',
      'Never forward this link or share it with anyone. CertiScholar personnel will never ask for your reset link or password.',
    ],
  });

  return {
    subject: 'Reset your CertiScholar password',
    htmlContent,
    textContent,
  };
}

export function buildStaffInviteEmail(params: {
  recipientName?: string;
  recipientEmail: string;
  role: UserRole;
  department: string;
  inviteCode: string;
  activationUrl: string;
  expiresAt: Date;
}): EmailTemplateOutput {
  const greetingName = params.recipientName?.trim() ? ` ${params.recipientName.trim()}` : '';
  const roleLabel = formatRoleLabel(params.role);
  const expiryFormatted = params.expiresAt.toUTCString();

  const { htmlContent, textContent } = renderBrandedEmailLayout({
    preheader: `You have been invited to join CertiScholar as ${roleLabel}.`,
    badgeText: 'Staff Invitation',
    heading: `Activate your ${roleLabel} workspace`,
    leadParagraph: `Hello${greetingName}, an administrator has invited you to join CertiScholar with privileged institutional access.`,
    ctaLabel: 'Accept Invitation & Create Account',
    ctaUrl: params.activationUrl,
    fallbackUrl: params.activationUrl,
    expiryHighlight: `This single-use invitation expires on ${expiryFormatted}.`,
    detailsRows: [
      { label: 'Assigned Role', value: roleLabel },
      { label: 'Department', value: params.department },
      { label: 'Bound Email', value: params.recipientEmail },
      { label: 'Invitation Code', value: params.inviteCode },
    ],
    securityInstructions: [
      'Public staff registration is disabled; your account will only activate for the invited email address.',
      'Use the invitation button above or enter the code manually on the registration screen.',
      'If you were not expecting an institutional invitation, disregard this email and notify your administrator.',
    ],
  });

  return {
    subject: `CertiScholar Invitation: ${roleLabel} Access`,
    htmlContent,
    textContent,
  };
}

export function buildStaffOnboardingEmail(params: {
  recipientName: string;
  recipientEmail: string;
  role: UserRole;
  department: string;
  signInUrl: string;
  onboardingSetupLink?: string;
}): EmailTemplateOutput {
  const roleLabel = formatRoleLabel(params.role);
  const primaryUrl = params.onboardingSetupLink || params.signInUrl;

  const { htmlContent, textContent } = renderBrandedEmailLayout({
    preheader: `Your CertiScholar ${roleLabel} account is ready. Complete password setup to begin.`,
    badgeText: 'Officer Provisioned',
    heading: 'Your CertiScholar account is ready',
    leadParagraph: `Hello ${params.recipientName}, your administrator has provisioned an institutional account for you. Click below to set your permanent password and sign in.`,
    ctaLabel: params.onboardingSetupLink ? 'Set Permanent Password' : 'Sign In to Workspace',
    ctaUrl: primaryUrl,
    fallbackUrl: primaryUrl,
    expiryHighlight: 'This initial password setup link expires in 72 hours for account protection.',
    detailsRows: [
      { label: 'Role', value: roleLabel },
      { label: 'Department', value: params.department },
      { label: 'Sign-In Email', value: params.recipientEmail },
    ],
    securityInstructions: [
      'Choose a strong unique password with at least 10 characters combining letters, numbers, and symbols.',
      'Your temporary credential will automatically expire once your personal password is saved.',
      'Do not share your setup link or credentials with anyone.',
    ],
  });

  return {
    subject: `Welcome to CertiScholar — Set Up Your ${roleLabel} Account`,
    htmlContent,
    textContent,
  };
}
