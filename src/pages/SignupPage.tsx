import React, { useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  ShieldCheck,
  Loader2,
  LockKeyhole,
  CheckCircle2,
  MailCheck,
  Eye,
  EyeOff,
  ArrowRight,
  RotateCcw,
} from "lucide-react";

interface VerifiedInvitation {
  team: "security" | "volunteers" | "media";
  departmentLabel: string;
  section: string | null;
  recipientName: string;
}

export default function SignupPage() {
  const urlToken = useMemo(() => {
    const queryToken = new URLSearchParams(window.location.search).get("token") || "";
    const hashToken = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") || "";
    return (queryToken || hashToken).trim().toLowerCase();
  }, []);

  const [manualToken, setManualToken] = useState(urlToken);
  const [email, setEmail] = useState("");
  const [verifiedInvite, setVerifiedInvite] = useState<VerifiedInvitation | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const activeToken = (urlToken || manualToken).trim().toLowerCase();

  const extractFunctionError = async (data: any, error: any, fallback: string) => {
    let message = data?.error || error?.message || fallback;
    try {
      const body = await error?.context?.json?.();
      if (body?.error) message = body.error;
    } catch {}
    return message;
  };

  const verifyInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);

    if (!supabase) {
      setNotice({ type: "error", text: "The registration service is temporarily unavailable." });
      return;
    }
    if (!/^[a-f0-9]{64}$/.test(activeToken)) {
      setNotice({
        type: "error",
        text: "Your invitation token is missing or invalid. Please open the personal registration link sent to your email.",
      });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setNotice({ type: "error", text: "Enter the exact email address where you received your invitation." });
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("team-signup", {
        body: { action: "verify_invite", token: activeToken, email: cleanEmail },
      });

      if (error || !data?.verified) {
        const msg = await extractFunctionError(
          data,
          error,
          "This email address does not match an active WEST MUN team invitation.",
        );
        setNotice({ type: "error", text: msg });
        return;
      }

      setVerifiedInvite({
        team: data.team,
        departmentLabel: data.departmentLabel || "Assigned Team",
        section: data.section || null,
        recipientName: data.recipientName || cleanEmail,
      });
      setNotice(null);
    } catch {
      setNotice({
        type: "error",
        text: "Could not verify your invitation right now. Check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const submitSignup = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);

    if (!supabase) {
      setNotice({ type: "error", text: "The signup service is temporarily unavailable." });
      return;
    }
    if (!verifiedInvite || !/^[a-f0-9]{64}$/.test(activeToken)) {
      setNotice({ type: "error", text: "Verify your invitation email before setting a password." });
      return;
    }
    if (password.length < 12) {
      setNotice({ type: "error", text: "Use a password with at least 12 characters." });
      return;
    }
    if (password !== confirmPassword) {
      setNotice({ type: "error", text: "The passwords do not match." });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("team-signup", {
        body: { action: "signup", token: activeToken, email: cleanEmail, password },
      });

      if (error || !data?.success) {
        const message = await extractFunctionError(data, error, "Could not create your team account.");
        setNotice({ type: "error", text: message });
        return;
      }

      const signedIn = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (signedIn.error) {
        setNotice({
          type: "success",
          text: `Your ${verifiedInvite.departmentLabel} account was created. Please sign in on the login page using your email and new password.`,
        });
        return;
      }

      window.location.replace(typeof data.redirectTo === "string" ? data.redirectTo : "/team-members");
    } catch {
      setNotice({
        type: "error",
        text: "A connection error occurred. Your invitation has not necessarily been consumed; try again or contact the Secretariat.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#070707] px-4 py-12 text-[#f5f5f5]">
      <div className="mx-auto flex min-h-[75vh] max-w-md items-center">
        <section className="w-full rounded-xl border border-[#d4af37]/25 bg-gradient-to-b from-[#15140f] to-[#0c0c0f] p-6 shadow-2xl sm:p-8">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-lg border border-[#d4af37]/30 bg-[#d4af37]/10 text-[#e2c258]">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>

          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#d4af37]">
            WEST MUN 2027 · Shared Team Registration
          </p>
          <h1 className="mt-2 font-serif text-3xl text-white">
            {verifiedInvite ? "Create your credentials" : "Verify your invitation"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            {verifiedInvite
              ? "Your invitation is verified. Create a secure password to finish activating your assigned team portal."
              : "Enter the email address that received your WEST MUN invitation. Your team department and role are assigned automatically from your invitation record."}
          </p>

          {!urlToken && !verifiedInvite && (
            <div className="mt-5 rounded-md border border-amber-500/30 bg-amber-950/20 p-3 text-xs leading-relaxed text-amber-200">
              No invitation token was detected in the URL. Open the personal link from your WEST MUN invitation email, or paste your 64-character token below.
            </div>
          )}

          {!verifiedInvite ? (
            <form onSubmit={verifyInvitation} className="mt-6 space-y-4">
              {!urlToken && (
                <div>
                  <label htmlFor="signup-token" className="mb-1.5 block text-xs font-medium text-neutral-300">
                    Invitation token
                  </label>
                  <input
                    id="signup-token"
                    type="text"
                    required
                    value={manualToken}
                    onChange={(e) => setManualToken(e.target.value)}
                    disabled={busy}
                    className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 font-mono text-xs text-white outline-none transition focus:border-[#d4af37]/70 disabled:opacity-50"
                    placeholder="Paste your 64-character invitation token"
                  />
                </div>
              )}

              <div>
                <label htmlFor="signup-email" className="mb-1.5 block text-xs font-medium text-neutral-300">
                  Invited email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                  className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none transition focus:border-[#d4af37]/70 disabled:opacity-50"
                  placeholder="Exact email from your invitation"
                />
              </div>

              {notice && (
                <div
                  role="status"
                  className={`rounded-md border p-3 text-sm ${
                    notice.type === "error"
                      ? "border-rose-500/30 bg-rose-950/20 text-rose-200"
                      : "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
                  }`}
                >
                  {notice.text}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !activeToken}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#e5c158] via-[#d4af37] to-[#aa8232] px-4 py-3 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <MailCheck className="h-4 w-4" aria-hidden="true" />}
                {busy ? "Verifying invitation…" : "Verify email & continue"}
                {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </form>
          ) : (
            <form onSubmit={submitSignup} className="mt-6 space-y-4">
              {/* Auto-detected Read-Only Assignment Badge */}
              <div className="rounded-lg border border-emerald-400/25 bg-emerald-950/20 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-emerald-200">Email &amp; invitation verified</p>
                      <p className="mt-0.5 text-xs text-neutral-300">{verifiedInvite.recipientName}</p>
                      <p className="font-mono text-[11px] text-neutral-400">{email.trim().toLowerCase()}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setVerifiedInvite(null);
                      setPassword("");
                      setConfirmPassword("");
                      setNotice(null);
                    }}
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Change
                  </button>
                </div>
                <div className="mt-3 border-t border-emerald-400/15 pt-2.5 text-[11px] text-neutral-300">
                  Assigned Department:{" "}
                  <strong className="text-[#e2c258]">
                    {verifiedInvite.departmentLabel}
                    {verifiedInvite.section ? ` · ${verifiedInvite.section}` : ""}
                  </strong>{" "}
                  <span className="text-neutral-500">(Team Member · Locked by invitation)</span>
                </div>
              </div>

              <div>
                <label htmlFor="signup-password" className="mb-1.5 block text-xs font-medium text-neutral-300">
                  Create password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={128}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={busy}
                    className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 pr-10 text-sm text-white outline-none transition focus:border-[#d4af37]/70 disabled:opacity-50"
                    placeholder="At least 12 characters"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-white"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="signup-confirm" className="mb-1.5 block text-xs font-medium text-neutral-300">
                  Confirm password
                </label>
                <input
                  id="signup-confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={busy}
                  className="w-full rounded-md border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none transition focus:border-[#d4af37]/70 disabled:opacity-50"
                  placeholder="Re-enter your password"
                />
              </div>

              {notice && (
                <div
                  role="status"
                  className={`rounded-md border p-3 text-sm ${
                    notice.type === "error"
                      ? "border-rose-500/30 bg-rose-950/20 text-rose-200"
                      : "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
                  }`}
                >
                  {notice.text}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#e5c158] via-[#d4af37] to-[#aa8232] px-4 py-3 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LockKeyhole className="h-4 w-4" aria-hidden="true" />}
                {busy ? "Creating team account…" : `Complete ${verifiedInvite.departmentLabel} registration`}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-[11px] text-neutral-400">
            Already have an account?{" "}
            <a href="/login" className="text-[#d4af37] underline underline-offset-4 hover:text-[#f1d985]">
              Sign in
            </a>
          </p>
          <p className="mt-4 text-center text-[11px] leading-relaxed text-neutral-500">
            WEST MUN will never ask you to share your password with a section head or admin.
          </p>
        </section>
      </div>
    </main>
  );
}
