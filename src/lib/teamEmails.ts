export type EmailDepartmentKey = 'security' | 'volunteers' | 'media';

export interface EmailDepartmentConfig {
  key: EmailDepartmentKey;
  tabLabel: string;
  label: string;
  subtitle: string;
  defaultSubject: string;
  defaultBody: string;
}

export const SHARED_SIGNUP_PATH = '/signup';

export const EMAIL_DEPARTMENTS: readonly EmailDepartmentConfig[] = [
  {
    key: 'security',
    tabLabel: 'Security Emails',
    label: 'Security',
    subtitle: 'Security & Protocol Officers',
    defaultSubject: 'WEST MUN 2027 — Security Team Invitation & Registration',
    defaultBody: [
      'Hello {name},',
      '',
      'Congratulations! You have been accepted to join the WEST MUN 2027 Security Team.',
      '',
      'Department: {department}',
      '',
      'To complete your onboarding and activate your WEST MUN Security portal account, open our shared team registration link below and verify using this exact email address:',
      '{registration_link}',
      '',
      'Important:',
      '• Your invitation token is private and single-use.',
      '• Your Security department and team member role will be assigned automatically upon verification.',
      '• Do not forward this personal link to anyone else.',
      '',
      'Warm regards,',
      'WEST MUN 2027 Secretariat',
    ].join('\n'),
  },
  {
    key: 'volunteers',
    tabLabel: 'Volunteers Emails',
    label: 'Volunteers',
    subtitle: 'Conference Volunteers & Logistics',
    defaultSubject: 'WEST MUN 2027 — Volunteers Team Invitation & Registration',
    defaultBody: [
      'Hello {name},',
      '',
      'Congratulations! You have been accepted to join the WEST MUN 2027 Volunteers Team.',
      '',
      'Department: {department}',
      '',
      'To complete your onboarding and activate your WEST MUN Volunteers portal account, open our shared team registration link below and verify using this exact email address:',
      '{registration_link}',
      '',
      'Important:',
      '• Your invitation token is private and single-use.',
      '• Your Volunteers department and team member role will be assigned automatically upon verification.',
      '• Do not forward this personal link to anyone else.',
      '',
      'Warm regards,',
      'WEST MUN 2027 Secretariat',
    ].join('\n'),
  },
  {
    key: 'media',
    tabLabel: 'Media & Press Emails',
    label: 'Media & Press',
    subtitle: 'Media & Press Corps',
    defaultSubject: 'WEST MUN 2027 — Media & Press Team Invitation & Registration',
    defaultBody: [
      'Hello {name},',
      '',
      'Congratulations! You have been accepted to join the WEST MUN 2027 Media & Press Team.',
      '',
      'Department: {department}',
      '',
      'To complete your onboarding and activate your WEST MUN Media & Press portal account, open our shared team registration link below and verify using this exact email address:',
      '{registration_link}',
      '',
      'Important:',
      '• Your invitation token is private and single-use.',
      '• Your Media & Press department and team member role will be assigned automatically upon verification.',
      '• Do not forward this personal link to anyone else.',
      '',
      'Warm regards,',
      'WEST MUN 2027 Secretariat',
    ].join('\n'),
  },
] as const;

export const EMAIL_DEPARTMENT_MAP: Record<EmailDepartmentKey, EmailDepartmentConfig> = {
  security: EMAIL_DEPARTMENTS[0],
  volunteers: EMAIL_DEPARTMENTS[1],
  media: EMAIL_DEPARTMENTS[2],
};

/**
 * Strictly normalizes department names to the 3 supported email teams:
 * Security ('security'), Volunteers ('volunteers'), and Media & Press ('media').
 * Rejects any other departments (e.g. IT, HR, Logistics, Finance).
 */
export function normalizeEmailDepartment(raw: unknown): EmailDepartmentKey | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'security') return 'security';
  if (cleaned === 'volunteers' || cleaned === 'volunteer') return 'volunteers';
  if (cleaned === 'media' || cleaned === 'media_press' || cleaned === 'media & press') {
    return 'media';
  }
  return null;
}

export function getDepartmentLabel(key: EmailDepartmentKey, section?: string | null): string {
  const base = EMAIL_DEPARTMENT_MAP[key].label;
  return section && section.trim() ? `${base} (${section.trim()})` : base;
}

export function buildSharedSignupUrl(siteUrl: string, token: string): string {
  const base = siteUrl.replace(/\/+$/, '');
  return `${base}${SHARED_SIGNUP_PATH}?token=${encodeURIComponent(token)}`;
}

export function renderEmailContent(
  template: string,
  vars: {
    name?: string | null;
    department: EmailDepartmentKey;
    section?: string | null;
    registrationLink: string;
  },
  options?: { ensureLink?: boolean },
): string {
  const cleanName = (vars.name || '').trim() || 'Team Member';
  const deptName = EMAIL_DEPARTMENT_MAP[vars.department].label;
  const fullDept = getDepartmentLabel(vars.department, vars.section);
  const link = vars.registrationLink.trim();

  const hasLinkToken =
    /\{registration_link\}|\{signup_url\}|\{invite_link\}/i.test(template);

  let rendered = template
    .replaceAll('{name}', cleanName)
    .replaceAll('{department}', fullDept)
    .replaceAll('{team}', deptName)
    .replaceAll('{section}', (vars.section || '').trim() || 'General')
    .replaceAll('{registration_link}', link)
    .replaceAll('{signup_url}', link)
    .replaceAll('{invite_link}', link);

  if (options?.ensureLink !== false && link && !hasLinkToken && !rendered.includes(link)) {
    rendered = `${rendered.trimEnd()}\n\nComplete your team registration using your personal link:\n${link}`;
  }

  return rendered;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      case "'":
        return '&#39;';
      default:
        return char;
    }
  });
}

export function buildStyledTeamEmailHtml(params: {
  subject: string;
  bodyText: string;
  departmentLabel: string;
  registrationLink?: string;
}): string {
  const safeSubject = escapeHtml(params.subject);
  const safeDept = escapeHtml(params.departmentLabel);
  const safeBody = escapeHtml(params.bodyText).replace(
    /(https:\/\/[^\s<>"']+)/g,
    (url) =>
      `<a href="${url}" style="color:#e2c258;text-decoration:underline;word-break:break-all">${url}</a>`,
  );

  const ctaHtml =
    params.registrationLink && /^https:\/\//i.test(params.registrationLink)
      ? `<div style="margin:26px 0 18px"><a href="${escapeHtml(
          params.registrationLink,
        )}" style="display:inline-block;padding:12px 24px;background:#d4af37;color:#0a0a0c;font-weight:700;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;border-radius:6px">Verify Email &amp; Create Account</a></div>`
      : '';

  return [
    '<!doctype html><html><body style="margin:0;padding:24px 12px;background:#070709;color:#f3efe6;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif">',
    '<div style="max-width:620px;margin:0 auto;border:1px solid rgba(212,175,55,0.35);border-radius:10px;background:#0e0e12;overflow:hidden">',
    '<div style="height:3px;background:linear-gradient(90deg,#9b7b22,#e2c258,#9b7b22)"></div>',
    '<div style="padding:28px 30px">',
    `<div style="font-size:11px;letter-spacing:0.22em;text-transform:uppercase;color:#d4af37;font-weight:700">WEST MUN 2027 · ${safeDept}</div>`,
    `<h2 style="margin:10px 0 18px;font-size:21px;line-height:1.35;color:#ffffff;font-weight:600">${safeSubject}</h2>`,
    `<div style="white-space:pre-wrap;font-size:14px;line-height:1.7;color:#e4dfd4">${safeBody}</div>`,
    ctaHtml,
    '<div style="margin-top:26px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.08);font-size:11.5px;color:#9b968b">',
    'Western Model United Nations · Official Team Onboarding',
    '</div></div></div></body></html>',
  ].join('');
}
