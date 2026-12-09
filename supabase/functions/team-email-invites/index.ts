import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const SITE_URL = (Deno.env.get("WESTMUN_SITE_URL") || "https://west-mun.vercel.app").replace(/\/$/, "");
const ALLOWED_ORIGINS = new Set(
  [
    SITE_URL,
    ...(Deno.env.get("WESTMUN_ALLOWED_ORIGINS") || "")
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""))
      .filter(Boolean),
  ].filter(Boolean),
);

const resolveOrigin = (origin: string) => {
  const normalized = origin.replace(/\/$/, "");
  if (normalized && ALLOWED_ORIGINS.has(normalized)) return normalized;
  if (/^http:\/\/localhost:\d+$/.test(normalized) && Deno.env.get("WESTMUN_ALLOW_LOCALHOST") === "true") {
    return normalized;
  }
  return "";
};

const corsHeaders = (origin: string) => ({
  "Access-Control-Allow-Origin": origin || SITE_URL,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const json = (body: unknown, status = 200, origin = SITE_URL) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...corsHeaders(origin) },
  });

type EmailDepartmentKey = "security" | "volunteers" | "media";

const VALID_DEPARTMENTS = new Set<EmailDepartmentKey>(["security", "volunteers", "media"]);

const normalizeDepartment = (raw: unknown): EmailDepartmentKey | null => {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === "security") return "security";
  if (cleaned === "volunteers" || cleaned === "volunteer") return "volunteers";
  if (cleaned === "media" || cleaned === "media_press" || cleaned === "media & press") return "media";
  return null;
};

const departmentLabel = (dept: EmailDepartmentKey, section?: string | null) => {
  const base = dept === "security" ? "Security" : dept === "volunteers" ? "Volunteers" : "Media & Press";
  return section && section.trim() ? `${base} (${section.trim()})` : base;
};

const normalizedEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 160;
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (len = 32) => {
  const b = new Uint8Array(len);
  crypto.getRandomValues(b);
  return hex(b);
};
const sha256 = async (value: string) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));

const b64 = (value: string) =>
  btoa(unescape(encodeURIComponent(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

function decodeB64url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), (c) => c.charCodeAt(0));
}

async function decryptToken(encrypted: string, secret: string) {
  const [version, ivText, cipherText] = encrypted.split(":");
  if (version !== "v1" || !ivText || !cipherText) throw new Error("Stored Gmail token format is invalid.");
  const keyBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  const key = await crypto.subtle.importKey("raw", keyBytes, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decodeB64url(ivText) }, key, decodeB64url(cipherText));
  return new TextDecoder().decode(plain);
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const renderTemplate = (
  template: string,
  vars: { name: string; dept: EmailDepartmentKey; section: string | null; registrationLink: string },
) => {
  const deptName = vars.dept === "security" ? "Security" : vars.dept === "volunteers" ? "Volunteers" : "Media & Press";
  const fullDept = departmentLabel(vars.dept, vars.section);
  const hasPlaceholder = /\{registration_link\}|\{signup_url\}|\{invite_link\}/i.test(template);
  let out = template
    .replaceAll("{name}", vars.name || "Team Member")
    .replaceAll("{department}", fullDept)
    .replaceAll("{team}", deptName)
    .replaceAll("{section}", vars.section?.trim() || "General")
    .replaceAll("{registration_link}", vars.registrationLink)
    .replaceAll("{signup_url}", vars.registrationLink)
    .replaceAll("{invite_link}", vars.registrationLink);
  if (!hasPlaceholder && !out.includes(vars.registrationLink)) {
    out = `${out.trimEnd()}\n\nComplete your team registration using your personal link:\n${vars.registrationLink}`;
  }
  return out;
};

const buildHtmlEmail = (params: { subject: string; bodyText: string; deptLabel: string; registrationLink: string }) => {
  const safeSubject = escapeHtml(params.subject);
  const safeDept = escapeHtml(params.deptLabel);
  const safeBody = escapeHtml(params.bodyText).replace(
    /(https:\/\/[^\s<>"']+)/g,
    (url) => `<a href="${url}" style="color:#e2c258;text-decoration:underline;word-break:break-all">${url}</a>`,
  );
  const ctaHtml =
    `<div style="margin:26px 0 18px"><a href="${escapeHtml(params.registrationLink)}" style="display:inline-block;padding:12px 24px;background:#d4af37;color:#0a0a0c;font-weight:700;font-size:13px;letter-spacing:0.06em;text-transform:uppercase;text-decoration:none;border-radius:6px">Verify Email &amp; Create Account</a></div>`;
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
    "Western Model United Nations · Official Team Onboarding",
    "</div></div></div></body></html>",
  ].join("");
};

async function getGmailAccessToken(db: ReturnType<typeof createClient>) {
  const encryptionSecret = Deno.env.get("GMAIL_TOKEN_ENCRYPTION_KEY");
  const clientId = Deno.env.get("GMAIL_CLIENT_ID");
  const clientSecret = Deno.env.get("GMAIL_CLIENT_SECRET");
  if (!encryptionSecret || !clientId || !clientSecret) {
    return { ok: false as const, status: 503, error: "Gmail OAuth credentials are not configured on the server." };
  }

  const stored = await db
    .from("gmail_oauth_credentials")
    .select("encrypted_refresh_token,connected_email")
    .eq("singleton", true)
    .maybeSingle();

  if (stored.error) {
    return { ok: false as const, status: 500, error: "Could not read shared Gmail credentials." };
  }
  if (!stored.data?.encrypted_refresh_token) {
    return { ok: false as const, status: 409, error: "Gmail is not connected yet. Connect Gmail in the Admin Dashboard before sending." };
  }

  let refreshToken: string;
  try {
    refreshToken = await decryptToken(stored.data.encrypted_refresh_token, encryptionSecret);
  } catch {
    return { ok: false as const, status: 500, error: "Stored Gmail authorization could not be decrypted. Reconnect Gmail." };
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!tokenRes.ok) {
    return { ok: false as const, status: 502, error: "Google could not refresh the Gmail authorization. Reconnect Gmail and try again." };
  }
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (typeof tokenJson?.access_token !== "string" || !tokenJson.access_token) {
    return { ok: false as const, status: 502, error: "Google did not return a valid Gmail access token." };
  }

  return {
    ok: true as const,
    accessToken: tokenJson.access_token as string,
    connectedEmail: (stored.data.connected_email as string | null) ?? null,
  };
}

Deno.serve(async (req: Request) => {
  const originHeader = req.headers.get("origin") ?? "";
  const allowedOrigin = resolveOrigin(originHeader);

  if (req.method === "OPTIONS") {
    if (!allowedOrigin) return new Response(null, { status: 403, headers: { "Vary": "Origin" } });
    return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, allowedOrigin || SITE_URL);
  if (originHeader && !allowedOrigin) return json({ error: "Origin not allowed." }, 403, "");

  const responseOrigin = allowedOrigin || SITE_URL;
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ error: "Server Supabase configuration is incomplete." }, 503, responseOrigin);

  const bearer = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i);
  if (!bearer) return json({ error: "Sign in as an authorized WEST MUN admin first." }, 401, responseOrigin);

  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const auth = await db.auth.getUser(bearer[1]);
  if (auth.error || !auth.data.user) return json({ error: "Your session is invalid or expired." }, 401, responseOrigin);

  const actorId = auth.data.user.id;
  const adminRow = await db.from("admins").select("user_id").eq("user_id", actorId).maybeSingle();
  if (adminRow.error || !adminRow.data) {
    return json({ error: "Only authorized WEST MUN admins can manage team invitation emails." }, 403, responseOrigin);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400, responseOrigin);
  }

  const action = body.action;

  // 1. Overview: load team_registrations + invites (NO token_hash) + sent email history for the 3 teams
  if (action === "overview") {
    const [regsRes, invitesRes, historyRes, gmailRow] = await Promise.all([
      db
        .from("team_registrations")
        .select("id,full_name,email,team,section,institution,status,created_at")
        .in("team", ["security", "volunteers", "volunteer", "media", "media_press"])
        .order("created_at", { ascending: false }),
      db
        .from("team_signup_invites")
        .select("id,registration_id,email,recipient_name,team,section,expires_at,redeemed_at,revoked_at,created_at,last_sent_at")
        .order("created_at", { ascending: false })
        .limit(1000),
      db
        .from("wm_email_messages")
        .select("id,applicant_id,department,invite_id,is_resend,recipient_email,recipient_name,subject,status,provider,provider_message_id,error_message,created_at,sent_at")
        .in("department", ["security", "volunteers", "media"])
        .order("created_at", { ascending: false })
        .limit(300),
      db
        .from("gmail_oauth_credentials")
        .select("connected_email,connected_at")
        .eq("singleton", true)
        .maybeSingle(),
    ]);

    if (regsRes.error || invitesRes.error || historyRes.error) {
      return json({
        error: regsRes.error?.message || invitesRes.error?.message || historyRes.error?.message || "Could not load email management records.",
      }, 500, responseOrigin);
    }

    const invites = (invitesRes.data || [])
      .map((inv) => {
        const dept = normalizeDepartment(inv.team);
        if (!dept) return null;
        return { ...inv, team: dept };
      })
      .filter(Boolean);

    const registrations = (regsRes.data || [])
      .map((reg) => {
        const dept = normalizeDepartment(reg.team);
        if (!dept) return null;
        return { ...reg, team: dept };
      })
      .filter(Boolean);

    return json({
      ok: true,
      siteUrl: SITE_URL,
      gmail: {
        connected: Boolean(gmailRow.data),
        email: gmailRow.data?.connected_email ?? null,
        connectedAt: gmailRow.data?.connected_at ?? null,
      },
      registrations,
      invites,
      history: historyRes.data || [],
    }, 200, responseOrigin);
  }

  // 2. Send or Resend invitation emails via connected Gmail OAuth account
  if (action === "send") {
    const dept = normalizeDepartment(body.department);
    if (!dept || !VALID_DEPARTMENTS.has(dept)) {
      return json({ error: "Select a valid team: Security, Volunteers, or Media & Press." }, 400, responseOrigin);
    }

    const subjectTemplate = typeof body.subject === "string" ? body.subject.trim() : "";
    const bodyTemplate = typeof body.body === "string" ? body.body.trim() : "";
    const isResend = Boolean(body.resend);

    if (!subjectTemplate || subjectTemplate.length > 200) {
      return json({ error: "Subject must be between 1 and 200 characters." }, 400, responseOrigin);
    }
    if (!bodyTemplate || bodyTemplate.length > 12000) {
      return json({ error: "Email body must be between 1 and 12,000 characters." }, 400, responseOrigin);
    }

    const rawRecipients = Array.isArray(body.recipients) ? body.recipients : [];
    if (rawRecipients.length === 0 || rawRecipients.length > 50) {
      return json({ error: "Choose between 1 and 50 recipients per send batch." }, 400, responseOrigin);
    }

    const gmail = await getGmailAccessToken(db);
    if (!gmail.ok) {
      return json({ error: gmail.error }, gmail.status, responseOrigin);
    }

    // Deduplicate recipients by lowercase email in this batch
    const seenEmails = new Set<string>();
    const results: Array<{
      email: string;
      name: string;
      status: "sent" | "skipped" | "failed";
      reason?: string;
      messageId?: string;
    }> = [];

    for (const rawItem of rawRecipients) {
      const item = (rawItem && typeof rawItem === "object" ? rawItem : {}) as {
        registrationId?: unknown;
        email?: unknown;
        fullName?: unknown;
        section?: unknown;
      };

      const candidateEmail = normalizedEmail(item.email);
      let candidateName = typeof item.fullName === "string" ? item.fullName.trim().slice(0, 120) : "";
      let candidateSection = typeof item.section === "string" && item.section.trim() ? item.section.trim().slice(0, 80) : null;
      const registrationId =
        typeof item.registrationId === "string" && /^[0-9a-f-]{36}$/i.test(item.registrationId)
          ? item.registrationId
          : null;

      if (!validEmail(candidateEmail)) {
        results.push({ email: candidateEmail || "unknown", name: candidateName || "Recipient", status: "failed", reason: "Invalid email address." });
        continue;
      }
      if (seenEmails.has(candidateEmail)) {
        results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "skipped", reason: "Duplicate recipient in batch." });
        continue;
      }
      seenEmails.add(candidateEmail);

      // If linked to an application, verify exact department & accepted status on server
      if (registrationId) {
        const regRes = await db
          .from("team_registrations")
          .select("id,full_name,email,team,section,status")
          .eq("id", registrationId)
          .maybeSingle();

        const reg = regRes.data;
        const regDept = normalizeDepartment(reg?.team);
        if (regRes.error || !reg) {
          results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "failed", reason: "Application record was not found." });
          continue;
        }
        if (regDept !== dept) {
          results.push({ email: candidateEmail, name: reg.full_name || candidateEmail, status: "failed", reason: "Applicant belongs to a different department." });
          continue;
        }
        if (reg.status !== "accepted") {
          results.push({ email: candidateEmail, name: reg.full_name || candidateEmail, status: "skipped", reason: `Application status is "${reg.status}" (must be accepted first).` });
          continue;
        }
        if (normalizedEmail(reg.email) !== candidateEmail) {
          results.push({ email: candidateEmail, name: reg.full_name || candidateEmail, status: "failed", reason: "Recipient email does not match the application record." });
          continue;
        }
        candidateName = (reg.full_name || candidateName || candidateEmail).trim();
        candidateSection = reg.section || candidateSection;
      }

      // Duplicate & completed-registration safeguards
      const existingInvitesRes = await db
        .from("team_signup_invites")
        .select("id,redeemed_at,revoked_at,last_sent_at")
        .eq("email", candidateEmail)
        .eq("team", dept)
        .order("created_at", { ascending: false })
        .limit(20);

      if (existingInvitesRes.error) {
        results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "failed", reason: "Could not check existing invitations." });
        continue;
      }

      const existingInvites = existingInvitesRes.data || [];
      if (existingInvites.some((inv) => Boolean(inv.redeemed_at))) {
        results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "skipped", reason: "Already registered a team account." });
        continue;
      }

      const activeUnsentOrSent = existingInvites.find((inv) => !inv.revoked_at && !inv.redeemed_at && Boolean(inv.last_sent_at));
      if (!isResend && activeUnsentOrSent) {
        results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "skipped", reason: "Already invited (use Resend to issue a fresh link)." });
        continue;
      }

      // Revoke any previous unredeemed invitations for this email + team before issuing a new single-use token
      const nowIso = new Date().toISOString();
      if (existingInvites.some((inv) => !inv.revoked_at && !inv.redeemed_at)) {
        await db
          .from("team_signup_invites")
          .update({ revoked_at: nowIso })
          .eq("email", candidateEmail)
          .eq("team", dept)
          .is("revoked_at", null)
          .is("redeemed_at", null);
      }

      const rawToken = randomHex(32);
      const tokenHash = await sha256(rawToken);
      const expiresIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

      const insertInvite = await db
        .from("team_signup_invites")
        .insert({
          registration_id: registrationId,
          email: candidateEmail,
          recipient_name: candidateName || candidateEmail.split("@")[0] || "Team Member",
          team: dept,
          section: candidateSection,
          token_hash: tokenHash,
          expires_at: expiresIso,
          created_by: actorId,
        })
        .select("id")
        .single();

      if (insertInvite.error || !insertInvite.data) {
        results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "failed", reason: "Could not create single-use invitation token." });
        continue;
      }

      const inviteId = insertInvite.data.id;
      const registrationLink = `${SITE_URL}/signup?token=${rawToken}`;
      const renderedSubject = renderTemplate(subjectTemplate, {
        name: candidateName || candidateEmail.split("@")[0] || "Team Member",
        dept,
        section: candidateSection,
        registrationLink,
      }).slice(0, 200);
      const renderedBody = renderTemplate(bodyTemplate, {
        name: candidateName || candidateEmail.split("@")[0] || "Team Member",
        dept,
        section: candidateSection,
        registrationLink,
      });
      const renderedHtml = buildHtmlEmail({
        subject: renderedSubject,
        bodyText: renderedBody,
        deptLabel: departmentLabel(dept, candidateSection),
        registrationLink,
      });

      const logInsert = await db
        .from("wm_email_messages")
        .insert({
          applicant_id: registrationId,
          applicant_type: "team",
          source_applicant_id: registrationId,
          department: dept,
          invite_id: inviteId,
          is_resend: isResend,
          recipient_email: candidateEmail,
          recipient_name: candidateName || "",
          subject: renderedSubject,
          body_text: renderedBody,
          body_html: renderedHtml,
          template_key: isResend ? "team_invite_resend" : "team_invite",
          status: "queued",
          provider: "gmail",
          sent_by: actorId,
        })
        .select("id")
        .single();

      const logId = logInsert.data?.id ?? null;

      try {
        const rawMime = [
          `To: ${candidateEmail}`,
          `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(renderedSubject)))}?=`,
          "MIME-Version: 1.0",
          'Content-Type: multipart/alternative; boundary="westmun-team-invite"',
          "",
          "--westmun-team-invite",
          "Content-Type: text/plain; charset=UTF-8",
          "Content-Transfer-Encoding: base64",
          "",
          b64(renderedBody),
          "--westmun-team-invite",
          "Content-Type: text/html; charset=UTF-8",
          "Content-Transfer-Encoding: base64",
          "",
          b64(renderedHtml),
          "--westmun-team-invite--",
          "",
        ].join("\r\n");

        const gmailRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${gmail.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ raw: b64(rawMime) }),
        });

        const gmailPayload = await gmailRes.json().catch(() => ({}));
        if (!gmailRes.ok) {
          const reason =
            typeof gmailPayload?.error?.message === "string"
              ? gmailPayload.error.message.slice(0, 300)
              : `Gmail API returned HTTP ${gmailRes.status}.`;
          if (logId) {
            await db.from("wm_email_messages").update({ status: "failed", error_message: reason }).eq("id", logId);
          }
          // Revoke the undelivered token so unused stale tokens do not accumulate
          await db.from("team_signup_invites").update({ revoked_at: new Date().toISOString() }).eq("id", inviteId);
          results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "failed", reason });
          continue;
        }

        const providerMessageId = typeof gmailPayload?.id === "string" ? gmailPayload.id : null;
        const sentAt = new Date().toISOString();
        if (logId) {
          await db
            .from("wm_email_messages")
            .update({
              status: "sent",
              provider_message_id: providerMessageId,
              sent_at: sentAt,
              error_message: null,
            })
            .eq("id", logId);
        }
        await db.from("team_signup_invites").update({ last_sent_at: sentAt }).eq("id", inviteId);

        results.push({
          email: candidateEmail,
          name: candidateName || candidateEmail,
          status: "sent",
          messageId: providerMessageId || undefined,
        });
      } catch (err) {
        const reason = err instanceof Error ? err.message.slice(0, 250) : "Unexpected Gmail network error.";
        if (logId) {
          await db.from("wm_email_messages").update({ status: "failed", error_message: reason }).eq("id", logId);
        }
        await db.from("team_signup_invites").update({ revoked_at: new Date().toISOString() }).eq("id", inviteId);
        results.push({ email: candidateEmail, name: candidateName || candidateEmail, status: "failed", reason });
      }
    }

    const summary = {
      sent: results.filter((r) => r.status === "sent").length,
      failed: results.filter((r) => r.status === "failed").length,
      skipped: results.filter((r) => r.status === "skipped").length,
    };

    return json({
      ok: summary.failed === 0,
      senderEmail: gmail.connectedEmail,
      summary,
      results,
    }, 200, responseOrigin);
  }

  return json({ error: "Unsupported action." }, 400, responseOrigin);
});
