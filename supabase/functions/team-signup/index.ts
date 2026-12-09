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

const normalizedEmail = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase() : "";
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 120;
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (length = 32) => {
  const b = new Uint8Array(length);
  crypto.getRandomValues(b);
  return hex(b);
};
const sha256 = async (value: string) =>
  hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));

const canonicalTeam = (team: unknown): "security" | "volunteers" | "media" | null => {
  if (typeof team !== "string") return null;
  const cleaned = team.trim().toLowerCase();
  if (cleaned === "security") return "security";
  if (cleaned === "volunteers" || cleaned === "volunteer") return "volunteers";
  if (cleaned === "media" || cleaned === "media_press" || cleaned === "media & press") return "media";
  return null;
};

const routeForTeam = (team: "security" | "volunteers" | "media") => {
  if (team === "security") return "/security";
  if (team === "media") return "/media";
  return "/volunteer";
};

const teamLabel = (team: "security" | "volunteers" | "media") => {
  if (team === "security") return "Security";
  if (team === "media") return "Media & Press";
  return "Volunteers";
};

const acceptanceMessage = (app: { full_name: string; team: string; section: string | null }, signupUrl: string) => {
  const firstName = (app.full_name || "").trim().split(/\s+/)[0] || "there";
  const canonical = canonicalTeam(app.team) || "volunteers";
  const assignment = app.section
    ? `${app.section} section of the ${teamLabel(canonical)} team`
    : `${teamLabel(canonical)} team`;
  return `Hi ${firstName},\n\nCongratulations! Your application to WEST MUN 2027 has been accepted for the ${assignment}.\n\n**Next step: create your team account**\n1. Open the shared registration link: ${signupUrl}\n2. Verify using the exact same email address you applied with.\n3. Create your password (your department is assigned automatically).\n\nThis invitation is single-use and personal to you. Please do not share it.\n\nIf you have any trouble signing up, reply to this email for help.\n\nBest regards,\nWEST MUN 2027 Secretariat`;
};

type InviteRow = {
  id: string;
  registration_id: string | null;
  email: string;
  recipient_name?: string | null;
  team: string;
  section: string | null;
  expires_at: string | null;
  redeemed_at: string | null;
  revoked_at: string | null;
  claimed_at: string | null;
  claim_id: string | null;
};

async function validateInviteAndEligibility(
  db: ReturnType<typeof createClient>,
  token: string,
  email: string,
): Promise<
  | {
      ok: true;
      invite: InviteRow;
      canonicalTeam: "security" | "volunteers" | "media";
      fullName: string;
      section: string | null;
      registrationId: string | null;
      tokenHash: string;
    }
  | { ok: false; status: number; error: string }
> {
  const tokenHash = await sha256(token);
  const inviteResult = await db
    .from("team_signup_invites")
    .select("id,registration_id,email,recipient_name,team,section,expires_at,redeemed_at,revoked_at,claimed_at,claim_id")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  const invite = inviteResult.data as InviteRow | null;
  if (inviteResult.error || !invite) {
    return {
      ok: false,
      status: 400,
      error: "No valid WEST MUN invitation matches this link. Request a new invitation from the Secretariat.",
    };
  }
  if (invite.redeemed_at) {
    return {
      ok: false,
      status: 409,
      error: "This single-use invitation has already been used. Sign in on the login page instead.",
    };
  }
  if (invite.revoked_at) {
    return {
      ok: false,
      status: 400,
      error: "This invitation link was replaced or revoked. Check your inbox for your latest invitation email.",
    };
  }
  const now = Date.now();
  if (invite.expires_at && !Number.isNaN(Date.parse(invite.expires_at)) && Date.parse(invite.expires_at) <= now) {
    return {
      ok: false,
      status: 400,
      error: "This invitation link has expired. Ask an administrator to resend your invitation.",
    };
  }
  if (normalizedEmail(invite.email) !== email) {
    return {
      ok: false,
      status: 403,
      error: "This email address is not authorized for this invitation. Enter the exact email that received the invitation.",
    };
  }

  const inviteTeam = canonicalTeam(invite.team);
  if (!inviteTeam) {
    return {
      ok: false,
      status: 409,
      error: "This invitation is not assigned to a valid WEST MUN team (Security, Volunteers, or Media & Press).",
    };
  }

  let resolvedName = (invite.recipient_name || "").trim();
  let resolvedSection = invite.section || null;
  let resolvedRegistrationId: string | null = invite.registration_id || null;

  if (invite.registration_id) {
    const applicationResult = await db
      .from("team_registrations")
      .select("id,full_name,email,team,section,status")
      .eq("id", invite.registration_id)
      .maybeSingle();
    const app = applicationResult.data;
    const appTeam = canonicalTeam(app?.team);
    if (
      applicationResult.error ||
      !app ||
      app.status !== "accepted" ||
      normalizedEmail(app.email) !== email ||
      appTeam !== inviteTeam
    ) {
      return {
        ok: false,
        status: 409,
        error: "This application is no longer eligible for registration. Contact the WEST MUN admin team.",
      };
    }
    if ((app.section || null) !== (invite.section || null)) {
      resolvedSection = app.section || null;
    }
    resolvedName = (app.full_name || resolvedName || "").trim();
    resolvedRegistrationId = app.id;

    // Prevent duplicate registration if another invitation for the same application was already redeemed
    const priorRedeemed = await db
      .from("team_signup_invites")
      .select("id")
      .eq("registration_id", app.id)
      .not("redeemed_at", "is", null)
      .limit(1)
      .maybeSingle();
    if (!priorRedeemed.error && priorRedeemed.data) {
      return {
        ok: false,
        status: 409,
        error: "An account has already been registered for this application. Sign in on the login page.",
      };
    }
  }

  return {
    ok: true,
    invite,
    canonicalTeam: inviteTeam,
    fullName: resolvedName || email.split("@")[0] || "Team Member",
    section: resolvedSection,
    registrationId: resolvedRegistrationId,
    tokenHash,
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
  if (!supabaseUrl || !serviceKey) return json({ error: "Signup service is not configured." }, 503, responseOrigin);
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400, responseOrigin);
  }
  const action = body.action;

  if (action === "create") {
    const bearer = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i);
    if (!bearer) return json({ error: "Sign in as an authorized WEST MUN admin or section head." }, 401, responseOrigin);
    const auth = await db.auth.getUser(bearer[1]);
    if (auth.error || !auth.data.user) return json({ error: "Your session is invalid or expired." }, 401, responseOrigin);
    const actorId = auth.data.user.id;
    const isAdmin = await db.from("admins").select("user_id").eq("user_id", actorId).maybeSingle();
    if (!isAdmin.data) {
      const headResult = await db.from("department_heads").select("department,section").eq("user_id", actorId).eq("active", true);
      if (headResult.error || !headResult.data?.length) {
        return json({ error: "Only an authorized admin or active section head can create signup links." }, 403, responseOrigin);
      }
      const registrationId = typeof body.registrationId === "string" ? body.registrationId : "";
      if (!/^[0-9a-f-]{36}$/i.test(registrationId)) return json({ error: "A valid application is required." }, 400, responseOrigin);
      const applicationResult = await db
        .from("team_registrations")
        .select("id,full_name,email,team,section,status,admin_finalized_at,admin_finalized_by")
        .eq("id", registrationId)
        .maybeSingle();
      if (applicationResult.error || !applicationResult.data) return json({ error: "Application not found." }, 404, responseOrigin);
      const app = applicationResult.data;
      if (app.status !== "accepted") return json({ error: "Only accepted applications can receive signup links." }, 409, responseOrigin);
      const permitted = headResult.data.some((h) => {
        const teamMatches = h.department === app.team ||
          (h.department === "media_press" && (app.team === "media" || app.team === "media_press")) ||
          (h.department === "media" && app.team === "media_press");
        const sectionMatches = !h.section || h.section === app.section;
        return teamMatches && sectionMatches;
      });
      if (!permitted) return json({ error: "You cannot create a link for this team or section." }, 403, responseOrigin);
      return await issueInvite(db, actorId, app, SITE_URL, responseOrigin);
    }
    const registrationId = typeof body.registrationId === "string" ? body.registrationId : "";
    if (!/^[0-9a-f-]{36}$/i.test(registrationId)) return json({ error: "A valid application is required." }, 400, responseOrigin);
    const applicationResult = await db
      .from("team_registrations")
      .select("id,full_name,email,team,section,status,admin_finalized_at,admin_finalized_by")
      .eq("id", registrationId)
      .maybeSingle();
    if (applicationResult.error || !applicationResult.data) return json({ error: "Application not found." }, 404, responseOrigin);
    if (applicationResult.data.status !== "accepted") return json({ error: "Only accepted applications can receive signup links." }, 409, responseOrigin);
    return await issueInvite(db, actorId, applicationResult.data, SITE_URL, responseOrigin);
  }

  if (action === "create_batch") {
    const bearer = (req.headers.get("authorization") ?? "").match(/^Bearer\s+(.+)$/i);
    if (!bearer) return json({ error: "Sign in as a WEST MUN admin first." }, 401, responseOrigin);
    const auth = await db.auth.getUser(bearer[1]);
    if (auth.error || !auth.data.user) return json({ error: "Your session is invalid or expired." }, 401, responseOrigin);
    const admin = await db.from("admins").select("user_id").eq("user_id", auth.data.user.id).maybeSingle();
    const headResult = admin.data
      ? null
      : await db.from("department_heads").select("department,section").eq("user_id", auth.data.user.id).eq("active", true);
    if (admin.error) return json({ error: "Could not verify admin permissions." }, 500, responseOrigin);
    if (!admin.data && (headResult?.error || !headResult?.data?.length)) {
      return json({ error: "Bulk signup links are available to authorized admins and active section heads." }, 403, responseOrigin);
    }
    const ids = Array.isArray(body.registrationIds) ? body.registrationIds : [];
    if (ids.length < 1 || ids.length > 25 || ids.some((id) => typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id))) {
      return json({ error: "Choose between 1 and 25 valid application IDs." }, 400, responseOrigin);
    }
    const uniqueIds = [...new Set(ids as string[])];
    const appsResult = await db
      .from("team_registrations")
      .select("id,full_name,email,team,section,status,admin_finalized_at,admin_finalized_by")
      .in("id", uniqueIds);
    if (appsResult.error) return json({ error: "Could not load the selected applications." }, 500, responseOrigin);
    const apps = appsResult.data ?? [];
    if (apps.length !== uniqueIds.length || apps.some((app) => app.status !== "accepted")) {
      return json({ error: "Every selected application must be accepted. No links were generated." }, 409, responseOrigin);
    }
    if (!admin.data) {
      const permitted = apps.every((app) =>
        headResult!.data!.some((h) => {
          const teamMatches = h.department === app.team ||
            (h.department === "media_press" && (app.team === "media" || app.team === "media_press")) ||
            (h.department === "media" && app.team === "media_press");
          return teamMatches && (!h.section || h.section === app.section);
        })
      );
      if (!permitted) return json({ error: "You can only generate bulk links for applications in your assigned team and section." }, 403, responseOrigin);
    }
    const links: Array<{ signupUrl: string; message?: string; applicantEmail: string; team: string; section: string | null; expiresAt: string }> = [];
    const failures: Array<{ registrationId: string; error: string }> = [];
    for (const app of apps) {
      const response = await issueInvite(db, auth.data.user.id, app, SITE_URL, responseOrigin);
      const result = await response.json();
      if (response.status >= 200 && response.status < 300 && result?.success && typeof result.signupUrl === "string") {
        links.push({
          signupUrl: result.signupUrl,
          message: result.message,
          applicantEmail: result.applicantEmail,
          team: result.team,
          section: result.section,
          expiresAt: result.expiresAt,
        });
      } else {
        failures.push({ registrationId: app.id, error: typeof result?.error === "string" ? result.error : "Could not create link." });
      }
    }
    return json({ success: failures.length === 0, links, failures }, failures.length && !links.length ? 500 : 201, responseOrigin);
  }

  if (action === "verify_invite") {
    const token = typeof body.token === "string" ? body.token.trim().toLowerCase() : "";
    const email = normalizedEmail(body.email);
    if (!/^[a-f0-9]{64}$/.test(token)) {
      return json({ verified: false, error: "This registration link is missing a valid invitation token." }, 400, responseOrigin);
    }
    if (!validEmail(email)) {
      return json({ verified: false, error: "Enter a valid email address." }, 400, responseOrigin);
    }
    const checked = await validateInviteAndEligibility(db, token, email);
    if (!checked.ok) {
      return json({ verified: false, error: checked.error }, checked.status, responseOrigin);
    }
    return json({
      verified: true,
      team: checked.canonicalTeam,
      departmentLabel: teamLabel(checked.canonicalTeam),
      section: checked.section,
      recipientName: checked.fullName,
    }, 200, responseOrigin);
  }

  if (action === "signup") {
    const token = typeof body.token === "string" ? body.token.trim().toLowerCase() : "";
    const email = normalizedEmail(body.email);
    const password = typeof body.password === "string" ? body.password : "";
    if (!/^[a-f0-9]{64}$/.test(token)) {
      return json({ error: "This signup link is invalid. Open the invitation link sent to your email." }, 400, responseOrigin);
    }
    if (!validEmail(email)) return json({ error: "Enter a valid email address." }, 400, responseOrigin);
    if (password.length < 12 || password.length > 128) {
      return json({ error: "Use a password between 12 and 128 characters." }, 400, responseOrigin);
    }

    const checked = await validateInviteAndEligibility(db, token, email);
    if (!checked.ok) {
      return json({ error: checked.error }, checked.status, responseOrigin);
    }

    const { invite, canonicalTeam: team, fullName, section, registrationId, tokenHash } = checked;

    const now = new Date();
    if (invite.claimed_at && new Date(invite.claimed_at).getTime() < now.getTime() - 10 * 60 * 1000) {
      await db.from("team_signup_invites").update({ claimed_at: null, claim_id: null })
        .eq("id", invite.id).eq("claim_id", invite.claim_id).is("revoked_at", null).is("redeemed_at", null);
    } else if (invite.claimed_at) {
      return json({ error: "This signup link is currently being processed. Wait a moment and try again." }, 409, responseOrigin);
    }

    const claimId = crypto.randomUUID();
    const claimResult = await db.from("team_signup_invites").update({ claimed_at: now.toISOString(), claim_id: claimId })
      .eq("id", invite.id).eq("token_hash", tokenHash).is("claimed_at", null).is("revoked_at", null).is("redeemed_at", null)
      .select("id").maybeSingle();
    if (claimResult.error || !claimResult.data) {
      return json({ error: "This signup link was just used or is no longer available." }, 409, responseOrigin);
    }

    const releaseClaim = async () => {
      await db.from("team_signup_invites").update({ claimed_at: null, claim_id: null })
        .eq("id", invite.id).eq("claim_id", claimId);
    };

    let accountUserId: string | null = null;
    let createdNewUser = false;
    let previousAppMetadata: Record<string, unknown> | null = null;

    // Department and role are derived strictly from the server-verified invitation record.
    // Any client-supplied team or role values are ignored.
    const appMetadataPayload: Record<string, unknown> = {
      wm_role: "team_member",
      wm_team: team,
      wm_section: section,
      ...(registrationId ? { wm_registration_id: registrationId } : { wm_invite_id: invite.id }),
    };

    const created = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
      app_metadata: appMetadataPayload,
    });

    if (!created.error && created.data.user) {
      accountUserId = created.data.user.id;
      createdNewUser = true;
    } else {
      const msg = created.error?.message || "";
      if (/already\s+(?:been\s+)?registered|already exists|duplicate key|email.*already/i.test(msg)) {
        const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
        if (!anonKey) {
          await releaseClaim();
          return json({ error: "An account already exists for this email. Sign in with its existing password, or ask the Secretariat for help." }, 409, responseOrigin);
        }
        const verifier = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
        const verified = await verifier.auth.signInWithPassword({ email, password });
        if (verified.error || !verified.data.user) {
          await releaseClaim();
          return json({ error: "An account already exists for this email. Enter your existing account password to link this invitation, or sign in directly." }, 409, responseOrigin);
        }
        const existingUser = verified.data.user;
        const existingMeta = (existingUser.app_metadata ?? {}) as Record<string, unknown>;
        const existingRole = String(existingMeta.wm_role ?? "");
        let conflictingAssignment = false;

        if (existingRole && existingRole !== "team_member") {
          const [adminAssignment, headAssignment, activePass] = await Promise.all([
            db.from("admins").select("user_id").eq("user_id", existingUser.id).maybeSingle(),
            db.from("department_heads").select("user_id").eq("user_id", existingUser.id).eq("active", true).maybeSingle(),
            db.from("wm_qr_passes").select("user_id").eq("user_id", existingUser.id).eq("active", true).maybeSingle(),
          ]);
          if (adminAssignment.error || headAssignment.error || activePass.error) {
            await verifier.auth.signOut();
            await releaseClaim();
            return json({ error: "Could not verify the existing WEST MUN assignment. Contact the Secretariat." }, 500, responseOrigin);
          }
          conflictingAssignment = Boolean(adminAssignment.data || headAssignment.data || activePass.data);
        } else if (existingRole === "team_member") {
          const sameRegistration = Boolean(registrationId && existingMeta.wm_registration_id === registrationId);
          const sameTeam = canonicalTeam(existingMeta.wm_team) === team;
          if (!sameRegistration || !sameTeam) {
            const oldRegistrationId = String(existingMeta.wm_registration_id ?? "");
            const [oldRegistration, activePass] = await Promise.all([
              oldRegistrationId
                ? db.from("team_registrations").select("id,status").eq("id", oldRegistrationId).maybeSingle()
                : Promise.resolve({ data: null, error: null }),
              db.from("wm_qr_passes").select("user_id").eq("user_id", existingUser.id).eq("active", true).maybeSingle(),
            ]);
            if (oldRegistration.error || activePass.error) {
              await verifier.auth.signOut();
              await releaseClaim();
              return json({ error: "Could not verify your existing WEST MUN assignment. Contact the Secretariat." }, 500, responseOrigin);
            }
            conflictingAssignment = Boolean(oldRegistration.data?.status === "accepted" && activePass.data);
          }
        }

        if (conflictingAssignment) {
          await verifier.auth.signOut();
          await releaseClaim();
          return json({ error: "This email already belongs to a different WEST MUN assignment. Contact the Secretariat to update permissions." }, 409, responseOrigin);
        }

        previousAppMetadata = { ...existingMeta };
        const linked = await db.auth.admin.updateUserById(existingUser.id, {
          user_metadata: {
            ...((existingUser.user_metadata ?? {}) as Record<string, unknown>),
            full_name: fullName,
          },
          app_metadata: {
            ...existingMeta,
            ...appMetadataPayload,
          },
        });
        await verifier.auth.signOut();
        if (linked.error || !linked.data.user) {
          await releaseClaim();
          console.error("[team-signup] Existing account assignment failed", { error: (linked.error?.message || "").slice(0, 160) });
          return json({ error: "Your existing account was verified, but its team assignment could not be updated. Contact the Secretariat." }, 500, responseOrigin);
        }
        accountUserId = existingUser.id;
      } else {
        await releaseClaim();
        console.error("[team-signup] Auth account creation failed", { error: msg.slice(0, 160) });
        return json({ error: "Could not create your account. Your invitation has not been consumed; please try again." }, 500, responseOrigin);
      }
    }

    if (!accountUserId) {
      await releaseClaim();
      return json({ error: "Could not verify the account. Please try again shortly." }, 500, responseOrigin);
    }

    // Strict single-use finalization: mark redeemed_at & verified_user_id atomically
    const finalized = await db
      .from("team_signup_invites")
      .update({
        redeemed_at: new Date().toISOString(),
        verified_user_id: accountUserId,
        claimed_at: null,
        claim_id: null,
      })
      .eq("id", invite.id)
      .eq("claim_id", claimId)
      .is("revoked_at", null)
      .is("redeemed_at", null)
      .select("id")
      .maybeSingle();

    if (finalized.error || !finalized.data) {
      let rollbackFailed = false;
      if (createdNewUser && accountUserId) {
        const rollback = await db.auth.admin.deleteUser(accountUserId);
        rollbackFailed = Boolean(rollback.error);
      } else if (accountUserId && previousAppMetadata) {
        const rollback = await db.auth.admin.updateUserById(accountUserId, { app_metadata: previousAppMetadata });
        rollbackFailed = Boolean(rollback.error);
      }
      await releaseClaim();
      console.error("[team-signup] Invite finalization failed", { rollback_failed: rollbackFailed });
      return json({ error: "Signup could not be finalized safely. Your link has not been consumed; please try again." }, 500, responseOrigin);
    }

    return json({
      success: true,
      team,
      departmentLabel: teamLabel(team),
      section,
      redirectTo: routeForTeam(team),
    }, 201, responseOrigin);
  }

  return json({ error: "Unsupported action." }, 400, responseOrigin);
});

async function issueInvite(
  db: ReturnType<typeof createClient>,
  actorId: string,
  app: { id: string; full_name: string; email: string; team: string; section: string | null; status: string },
  siteUrl: string,
  responseOrigin: string,
) {
  const email = normalizedEmail(app.email);
  const canonical = canonicalTeam(app.team);
  if (!canonical) return json({ error: "Only Security, Volunteers, and Media & Press applications are supported." }, 400, responseOrigin);
  if (app.status !== "accepted") return json({ error: "Only accepted applications can receive signup links." }, 409, responseOrigin);
  if (!validEmail(email)) return json({ error: "This application does not have a valid email address." }, 422, responseOrigin);

  const token = randomHex(32);
  const tokenHash = await sha256(token);
  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const revoke = await db
    .from("team_signup_invites")
    .update({ revoked_at: now.toISOString() })
    .eq("registration_id", app.id)
    .is("revoked_at", null)
    .is("redeemed_at", null);
  if (revoke.error) return json({ error: "Could not replace the previous signup link." }, 500, responseOrigin);

  const inserted = await db
    .from("team_signup_invites")
    .insert({
      registration_id: app.id,
      email,
      recipient_name: (app.full_name || "").trim(),
      team: canonical,
      section: app.section || null,
      token_hash: tokenHash,
      expires_at: expires.toISOString(),
      created_by: actorId,
    })
    .select("id,expires_at")
    .single();

  if (inserted.error || !inserted.data) {
    console.error("[team-signup] Invite creation failed", { code: inserted.error?.code });
    return json({ error: "Could not create the signup link. Please try again." }, 500, responseOrigin);
  }

  const signupUrl = `${siteUrl}/signup?token=${token}`;
  return json({
    success: true,
    signupUrl,
    message: acceptanceMessage(app, signupUrl),
    expiresAt: inserted.data.expires_at,
    applicantEmail: email,
    team: canonical,
    section: app.section,
  }, 201, responseOrigin);
}
