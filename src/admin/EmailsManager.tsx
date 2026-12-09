import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  HeartHandshake,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  EMAIL_DEPARTMENTS,
  EMAIL_DEPARTMENT_MAP,
  buildSharedSignupUrl,
  getDepartmentLabel,
  normalizeEmailDepartment,
  renderEmailContent,
  type EmailDepartmentKey,
} from '../lib/teamEmails';
import {
  ConfirmDialog,
  EmptyState,
  LoadingPanel,
  Modal,
  Notice,
  PageHeader,
  Panel,
  PanelHeader,
  SegmentedTabs,
  StatCard,
  Toast,
  btnDanger,
  btnGhost,
  btnPrimary,
  btnSecondary,
  cx,
  inputCls,
  labelCls,
} from '../dashboard/ui';
import type { Row } from './ui';

type InvitationStatus = 'not_invited' | 'invited' | 'registered' | 'failed';
type RecipientFilter = 'all' | InvitationStatus;

interface InviteRecord {
  id: string;
  registration_id: string | null;
  email: string;
  recipient_name: string;
  team: EmailDepartmentKey;
  section: string | null;
  expires_at: string | null;
  redeemed_at: string | null;
  revoked_at: string | null;
  created_at: string;
  last_sent_at: string | null;
}

interface EmailHistoryRow {
  id: string;
  applicant_id: string | null;
  department: EmailDepartmentKey;
  invite_id: string | null;
  is_resend: boolean;
  recipient_email: string;
  recipient_name: string;
  subject: string;
  status: 'queued' | 'sent' | 'failed';
  provider: string;
  provider_message_id: string | null;
  error_message: string | null;
  created_at: string;
  sent_at: string | null;
}

interface DepartmentRecipient {
  key: string;
  registrationId: string | null;
  email: string;
  fullName: string;
  department: EmailDepartmentKey;
  section: string | null;
  institution: string;
  applicationStatus: string;
  eligibleToInvite: boolean;
  invitationStatus: InvitationStatus;
  lastSentAt: string | null;
  redeemedAt: string | null;
  errorMessage: string | null;
  isManual: boolean;
}

interface BatchSendResult {
  email: string;
  name: string;
  status: 'sent' | 'skipped' | 'failed';
  reason?: string;
}

interface EmailsManagerProps {
  teamRegistrations: Row[];
  isSuperAdmin: boolean;
  onRefreshRegistrations: () => void;
}

const DEPT_ICONS: Record<EmailDepartmentKey, typeof Shield> = {
  security: Shield,
  volunteers: HeartHandshake,
  media: Camera,
};

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export const EmailsManager: React.FC<EmailsManagerProps> = ({
  teamRegistrations,
  isSuperAdmin,
  onRefreshRegistrations,
}) => {
  const [activeDept, setActiveDept] = useState<EmailDepartmentKey>('security');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [siteUrl, setSiteUrl] = useState('https://west-mun.vercel.app');

  // Shared Gmail connection state
  const [gmailStatus, setGmailStatus] = useState<'checking' | 'connected' | 'not_connected' | 'error'>('checking');
  const [gmailEmail, setGmailEmail] = useState<string | null>(null);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailNotice, setGmailNotice] = useState<string | null>(null);

  // Server overview data
  const [serverRegistrations, setServerRegistrations] = useState<Row[]>([]);
  const [invites, setInvites] = useState<InviteRecord[]>([]);
  const [history, setHistory] = useState<EmailHistoryRow[]>([]);
  const [manualRecipients, setManualRecipients] = useState<
    Array<{ email: string; fullName: string; section: string | null; department: EmailDepartmentKey }>
  >([]);

  // Add manual recipient inline form
  const [showAddRecipient, setShowAddRecipient] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualSection, setManualSection] = useState('');
  const [manualError, setManualError] = useState('');

  // Filters & selection per department
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RecipientFilter>('all');
  const [selectedEmailsByDept, setSelectedEmailsByDept] = useState<Record<EmailDepartmentKey, string[]>>({
    security: [],
    volunteers: [],
    media: [],
  });

  // Per-department email drafts
  const [drafts, setDrafts] = useState<Record<EmailDepartmentKey, { subject: string; body: string }>>({
    security: {
      subject: EMAIL_DEPARTMENT_MAP.security.defaultSubject,
      body: EMAIL_DEPARTMENT_MAP.security.defaultBody,
    },
    volunteers: {
      subject: EMAIL_DEPARTMENT_MAP.volunteers.defaultSubject,
      body: EMAIL_DEPARTMENT_MAP.volunteers.defaultBody,
    },
    media: {
      subject: EMAIL_DEPARTMENT_MAP.media.defaultSubject,
      body: EMAIL_DEPARTMENT_MAP.media.defaultBody,
    },
  });

  // Send / Preview / Resend / Toast state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmSendOpen, setConfirmSendOpen] = useState(false);
  const [resendTarget, setResendTarget] = useState<DepartmentRecipient | null>(null);
  const [sending, setSending] = useState(false);
  const [sendProgressText, setSendProgressText] = useState('');
  const [batchReport, setBatchReport] = useState<{
    department: EmailDepartmentKey;
    sent: number;
    skipped: number;
    failed: number;
    results: BatchSendResult[];
  } | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' | 'info' } | null>(null);

  const loadGmailStatus = useCallback(async () => {
    if (!supabase) return;
    setGmailBusy(true);
    setGmailNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke('gmail-oauth-status');
      if (error || !data) {
        setGmailStatus('error');
        return;
      }
      if (data.connected && data.email) {
        setGmailStatus('connected');
        setGmailEmail(data.email);
      } else {
        setGmailStatus('not_connected');
        setGmailEmail(null);
        if (typeof data.message === 'string' && data.message) {
          setGmailNotice(data.message);
        }
      }
    } catch {
      setGmailStatus('error');
    } finally {
      setGmailBusy(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!supabase) {
      setLoadError('Supabase is not configured on this deployment.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const { data, error } = await supabase.functions.invoke('team-email-invites', {
        body: { action: 'overview' },
      });
      if (error || !data?.ok) {
        let msg = data?.error || error?.message || 'Could not load email management records.';
        try {
          const parsed = await (error as { context?: { json?: () => Promise<{ error?: string }> } })?.context?.json?.();
          if (parsed?.error) msg = parsed.error;
        } catch {}
        setLoadError(msg);
      } else {
        if (typeof data.siteUrl === 'string' && data.siteUrl) setSiteUrl(data.siteUrl);
        setServerRegistrations(Array.isArray(data.registrations) ? data.registrations : []);
        setInvites(Array.isArray(data.invites) ? data.invites : []);
        setHistory(Array.isArray(data.history) ? data.history : []);
        if (data.gmail?.connected && data.gmail?.email) {
          setGmailStatus('connected');
          setGmailEmail(data.gmail.email);
        }
      }
    } catch {
      setLoadError('Could not reach the email management service. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGmailStatus();
    void loadOverview();
  }, [loadGmailStatus, loadOverview]);

  const handleConnectGmail = async () => {
    if (!supabase || gmailBusy) return;
    setGmailBusy(true);
    setGmailNotice(null);
    try {
      const { data, error } = await supabase.functions.invoke('gmail-oauth-start');
      if (error) {
        if ((error as { status?: number })?.status === 409) {
          setGmailNotice('A shared Gmail connection already exists. Only the IT Super Admin can replace it.');
        } else {
          setGmailNotice('Could not initiate Gmail authorization.');
        }
        return;
      }
      const url = data?.authorization_url || data?.url;
      if (typeof url === 'string' && /^https:\/\//i.test(url)) {
        window.location.href = url;
      } else {
        setGmailNotice('Google authorization URL was not returned.');
      }
    } catch {
      setGmailNotice('Could not connect Gmail right now.');
    } finally {
      setGmailBusy(false);
    }
  };

  const handleDisconnectGmail = async () => {
    if (!supabase || gmailBusy || !isSuperAdmin) return;
    setGmailBusy(true);
    setGmailNotice(null);
    try {
      const { error } = await supabase.functions.invoke('gmail-oauth-disconnect', {
        body: { confirm: true },
      });
      if (error) {
        setGmailNotice('Could not disconnect the shared Gmail account.');
        return;
      }
      await loadGmailStatus();
      setToast({ message: 'Shared Gmail disconnected.', tone: 'info' });
    } catch {
      setGmailNotice('Could not disconnect the shared Gmail account.');
    } finally {
      setGmailBusy(false);
    }
  };

  // Merge team_registrations (preferring serverRegistrations, falling back to AdminApp prop) + invites + manual additions
  const recipientsByDept = useMemo(() => {
    const sourceRegs = serverRegistrations.length > 0 ? serverRegistrations : teamRegistrations;
    const grouped: Record<EmailDepartmentKey, DepartmentRecipient[]> = {
      security: [],
      volunteers: [],
      media: [],
    };

    const byDeptAndEmail: Record<EmailDepartmentKey, Map<string, DepartmentRecipient>> = {
      security: new Map(),
      volunteers: new Map(),
      media: new Map(),
    };

    // Index invites & email logs by (dept, email)
    const inviteMap = new Map<string, InviteRecord[]>();
    for (const inv of invites) {
      const dept = normalizeEmailDepartment(inv.team);
      if (!dept) continue;
      const key = `${dept}:${inv.email.toLowerCase()}`;
      const list = inviteMap.get(key) || [];
      list.push(inv);
      inviteMap.set(key, list);
    }

    const historyMap = new Map<string, EmailHistoryRow[]>();
    for (const row of history) {
      const dept = normalizeEmailDepartment(row.department);
      if (!dept) continue;
      const key = `${dept}:${row.recipient_email.toLowerCase()}`;
      const list = historyMap.get(key) || [];
      list.push(row);
      historyMap.set(key, list);
    }

    const computeStatus = (dept: EmailDepartmentKey, email: string) => {
      const k = `${dept}:${email.toLowerCase()}`;
      const invList = inviteMap.get(k) || [];
      const histList = historyMap.get(k) || [];

      const redeemed = invList.find((inv) => Boolean(inv.redeemed_at));
      if (redeemed) {
        return {
          status: 'registered' as const,
          lastSentAt: redeemed.last_sent_at || redeemed.created_at,
          redeemedAt: redeemed.redeemed_at,
          errorMessage: null,
        };
      }

      const activeSentInvite = invList.find(
        (inv) => !inv.revoked_at && !inv.redeemed_at && Boolean(inv.last_sent_at),
      );
      const latestHist = histList[0];
      if (latestHist?.status === 'failed' && !activeSentInvite) {
        return {
          status: 'failed' as const,
          lastSentAt: latestHist.created_at,
          redeemedAt: null,
          errorMessage: latestHist.error_message || 'Delivery failed',
        };
      }
      if (activeSentInvite || latestHist?.status === 'sent') {
        return {
          status: 'invited' as const,
          lastSentAt: activeSentInvite?.last_sent_at || latestHist?.sent_at || activeSentInvite?.created_at || null,
          redeemedAt: null,
          errorMessage: null,
        };
      }
      return {
        status: 'not_invited' as const,
        lastSentAt: null,
        redeemedAt: null,
        errorMessage: null,
      };
    };

    for (const reg of sourceRegs) {
      const dept = normalizeEmailDepartment(reg.team);
      if (!dept) continue;
      const cleanEmail = String(reg.email || '').trim().toLowerCase();
      if (!cleanEmail) continue;
      const statusMeta = computeStatus(dept, cleanEmail);
      const appStatus = String(reg.status || 'received');
      byDeptAndEmail[dept].set(cleanEmail, {
        key: `${dept}:${cleanEmail}`,
        registrationId: reg.id || null,
        email: cleanEmail,
        fullName: String(reg.full_name || '').trim() || cleanEmail,
        department: dept,
        section: reg.section ? String(reg.section) : null,
        institution: String(reg.institution || ''),
        applicationStatus: appStatus,
        eligibleToInvite: appStatus === 'accepted',
        invitationStatus: statusMeta.status,
        lastSentAt: statusMeta.lastSentAt,
        redeemedAt: statusMeta.redeemedAt,
        errorMessage: statusMeta.errorMessage,
        isManual: false,
      });
    }

    // Include manual/invite-only members from existing invites or in-session additions
    for (const inv of invites) {
      const dept = normalizeEmailDepartment(inv.team);
      if (!dept) continue;
      const cleanEmail = inv.email.toLowerCase();
      if (byDeptAndEmail[dept].has(cleanEmail)) continue;
      const statusMeta = computeStatus(dept, cleanEmail);
      byDeptAndEmail[dept].set(cleanEmail, {
        key: `${dept}:${cleanEmail}`,
        registrationId: inv.registration_id,
        email: cleanEmail,
        fullName: inv.recipient_name || cleanEmail,
        department: dept,
        section: inv.section,
        institution: 'Direct Team Invite',
        applicationStatus: 'accepted',
        eligibleToInvite: true,
        invitationStatus: statusMeta.status,
        lastSentAt: statusMeta.lastSentAt,
        redeemedAt: statusMeta.redeemedAt,
        errorMessage: statusMeta.errorMessage,
        isManual: true,
      });
    }

    for (const manual of manualRecipients) {
      const cleanEmail = manual.email.toLowerCase();
      if (byDeptAndEmail[manual.department].has(cleanEmail)) continue;
      const statusMeta = computeStatus(manual.department, cleanEmail);
      byDeptAndEmail[manual.department].set(cleanEmail, {
        key: `${manual.department}:${cleanEmail}`,
        registrationId: null,
        email: cleanEmail,
        fullName: manual.fullName || cleanEmail,
        department: manual.department,
        section: manual.section,
        institution: 'Direct Team Invite',
        applicationStatus: 'accepted',
        eligibleToInvite: true,
        invitationStatus: statusMeta.status,
        lastSentAt: statusMeta.lastSentAt,
        redeemedAt: statusMeta.redeemedAt,
        errorMessage: statusMeta.errorMessage,
        isManual: true,
      });
    }

    (['security', 'volunteers', 'media'] as const).forEach((dept) => {
      grouped[dept] = Array.from(byDeptAndEmail[dept].values()).sort((a, b) => {
        if (a.eligibleToInvite !== b.eligibleToInvite) return a.eligibleToInvite ? -1 : 1;
        return a.fullName.localeCompare(b.fullName);
      });
    });

    return grouped;
  }, [history, invites, manualRecipients, serverRegistrations, teamRegistrations]);

  const activeRecipients = recipientsByDept[activeDept];
  const selectedEmails = selectedEmailsByDept[activeDept];
  const activeDraft = drafts[activeDept];
  const activeDeptConfig = EMAIL_DEPARTMENT_MAP[activeDept];

  const filteredRecipients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeRecipients.filter((rec) => {
      if (statusFilter !== 'all' && rec.invitationStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.fullName.toLowerCase().includes(q) ||
        rec.email.toLowerCase().includes(q) ||
        (rec.section || '').toLowerCase().includes(q) ||
        rec.institution.toLowerCase().includes(q)
      );
    });
  }, [activeRecipients, searchQuery, statusFilter]);

  const activeHistory = useMemo(
    () => history.filter((row) => normalizeEmailDepartment(row.department) === activeDept),
    [activeDept, history],
  );

  const deptStats = useMemo(() => {
    const accepted = activeRecipients.filter((r) => r.eligibleToInvite);
    return {
      acceptedCount: accepted.length,
      notInvitedCount: accepted.filter((r) => r.invitationStatus === 'not_invited').length,
      invitedCount: accepted.filter((r) => r.invitationStatus === 'invited').length,
      registeredCount: accepted.filter((r) => r.invitationStatus === 'registered').length,
      failedCount: accepted.filter((r) => r.invitationStatus === 'failed').length,
    };
  }, [activeRecipients]);

  const eligibleForFirstSend = useMemo(
    () =>
      activeRecipients.filter(
        (r) =>
          r.eligibleToInvite &&
          (r.invitationStatus === 'not_invited' || r.invitationStatus === 'failed'),
      ),
    [activeRecipients],
  );

  const selectedRecipientObjects = useMemo(
    () => activeRecipients.filter((r) => selectedEmails.includes(r.email)),
    [activeRecipients, selectedEmails],
  );

  const setDeptSelection = (emails: string[]) => {
    setSelectedEmailsByDept((prev) => ({ ...prev, [activeDept]: emails }));
  };

  const toggleRecipient = (email: string) => {
    setDeptSelection(
      selectedEmails.includes(email)
        ? selectedEmails.filter((item) => item !== email)
        : [...selectedEmails, email],
    );
  };

  const selectAllEligible = () => {
    const visibleEligible = filteredRecipients
      .filter((r) => r.eligibleToInvite && r.invitationStatus !== 'registered')
      .map((r) => r.email);
    setDeptSelection([...new Set(visibleEligible)]);
  };

  const selectUninvitedOnly = () => {
    const uninvited = eligibleForFirstSend.map((r) => r.email);
    setDeptSelection([...new Set(uninvited)]);
  };

  const handleAddManualRecipient = (event: React.FormEvent) => {
    event.preventDefault();
    setManualError('');
    const cleanEmail = manualEmail.trim().toLowerCase();
    const cleanName = manualName.trim().replace(/\s+/g, ' ');
    if (!cleanName || cleanName.length < 2) {
      setManualError('Enter the team member full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setManualError('Enter a valid email address.');
      return;
    }
    if (activeRecipients.some((r) => r.email === cleanEmail)) {
      setManualError('This email is already listed in this department.');
      return;
    }
    setManualRecipients((prev) => [
      {
        email: cleanEmail,
        fullName: cleanName,
        section: manualSection.trim() || null,
        department: activeDept,
      },
      ...prev,
    ]);
    setDeptSelection([...new Set([...selectedEmails, cleanEmail])]);
    setManualName('');
    setManualEmail('');
    setManualSection('');
    setShowAddRecipient(false);
    setToast({ message: `Added ${cleanName} to ${activeDeptConfig.label} recipients.`, tone: 'success' });
  };

  const updateDraft = (field: 'subject' | 'body', value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [activeDept]: { ...prev[activeDept], [field]: value },
    }));
  };

  const insertPlaceholder = (token: string) => {
    updateDraft('body', `${activeDraft.body.trimEnd()} ${token}`);
  };

  const previewSample = useMemo(() => {
    const target =
      selectedRecipientObjects[0] ||
      activeRecipients.find((r) => r.eligibleToInvite) || {
        fullName: 'Layla Al-Harbi',
        email: 'member@example.com',
        department: activeDept,
        section: null,
      };
    const sampleUrl = buildSharedSignupUrl(siteUrl, 'single-use-token-generated-on-send');
    return {
      recipientName: target.fullName,
      recipientEmail: target.email,
      section: target.section,
      subject: renderEmailContent(
        activeDraft.subject,
        { name: target.fullName, department: activeDept, section: target.section, registrationLink: sampleUrl },
        { ensureLink: false },
      ),
      body: renderEmailContent(
        activeDraft.body,
        { name: target.fullName, department: activeDept, section: target.section, registrationLink: sampleUrl },
        { ensureLink: true },
      ),
      sampleUrl,
    };
  }, [activeDept, activeDraft, activeRecipients, selectedRecipientObjects, siteUrl]);

  const executeSendBatch = async (
    recipientsToSend: DepartmentRecipient[],
    options: { resend: boolean },
  ) => {
    if (!supabase || sending || recipientsToSend.length === 0) return;
    setSending(true);
    setBatchReport(null);
    setSendProgressText(
      `Sending ${recipientsToSend.length} ${activeDeptConfig.label} invitation${recipientsToSend.length === 1 ? '' : 's'} via Gmail…`,
    );

    try {
      const { data, error } = await supabase.functions.invoke('team-email-invites', {
        body: {
          action: 'send',
          department: activeDept,
          subject: activeDraft.subject,
          body: activeDraft.body,
          resend: options.resend,
          recipients: recipientsToSend.map((r) => ({
            registrationId: r.registrationId,
            email: r.email,
            fullName: r.fullName,
            section: r.section,
          })),
        },
      });

      if (error || !data?.summary) {
        let message = data?.error || error?.message || 'Failed to send invitation emails.';
        try {
          const parsed = await (error as { context?: { json?: () => Promise<{ error?: string }> } })?.context?.json?.();
          if (parsed?.error) message = parsed.error;
        } catch {}
        setToast({ message, tone: 'error' });
        return;
      }

      const summary = data.summary as { sent: number; skipped: number; failed: number };
      const results = (Array.isArray(data.results) ? data.results : []) as BatchSendResult[];
      setBatchReport({
        department: activeDept,
        sent: summary.sent,
        skipped: summary.skipped,
        failed: summary.failed,
        results,
      });

      if (summary.sent > 0 && summary.failed === 0) {
        setToast({
          message: `Sent ${summary.sent} ${activeDeptConfig.label} invitation email${summary.sent === 1 ? '' : 's'}.`,
          tone: 'success',
        });
        setDeptSelection([]);
      } else if (summary.failed > 0) {
        setToast({
          message: `${summary.sent} sent, ${summary.failed} failed. Review delivery details below.`,
          tone: 'error',
        });
      } else {
        setToast({
          message: `No emails sent (${summary.skipped} skipped — already invited or registered).`,
          tone: 'info',
        });
      }

      await loadOverview();
      onRefreshRegistrations();
    } catch {
      setToast({ message: 'Network error while dispatching invitation emails.', tone: 'error' });
    } finally {
      setSending(false);
      setSendProgressText('');
      setConfirmSendOpen(false);
      setResendTarget(null);
    }
  };

  const renderInvitationBadge = (status: InvitationStatus) => {
    switch (status) {
      case 'registered':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/[0.08] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.07em] text-emerald-300">
            <UserCheck className="h-3 w-3" aria-hidden="true" />
            Registered
          </span>
        );
      case 'invited':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/30 bg-[#d4af37]/[0.1] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.07em] text-[#e2c258]">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Invited
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/25 bg-rose-400/[0.08] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.07em] text-rose-300">
            <XCircle className="h-3 w-3" aria-hidden="true" />
            Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.07em] text-neutral-400">
            Not Invited
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Team onboarding & invitations"
        title="Emails"
        description="Send official single-use registration invitations from the authorized WEST MUN Gmail account across Security, Volunteers, and Media & Press. Every invitation directs recipients to the same shared registration portal and automatically assigns their department."
        actions={
          <button
            type="button"
            onClick={() => {
              void loadGmailStatus();
              void loadOverview();
            }}
            disabled={loading || sending}
            className={btnSecondary}
          >
            <RefreshCw className={cx('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
            Refresh
          </button>
        }
      />

      {/* Shared Gmail OAuth Status */}
      <Panel className="border-[#d4af37]/20 bg-[#101013]">
        <PanelHeader
          eyebrow="Authorized sender"
          title="Gmail OAuth Integration"
          description="All team invitation emails are dispatched through the shared connected Gmail account."
          action={
            <button
              type="button"
              onClick={() => void loadGmailStatus()}
              disabled={gmailBusy}
              className={btnGhost}
            >
              <RefreshCw className={cx('h-3.5 w-3.5', gmailBusy && 'animate-spin')} aria-hidden="true" />
              Check Gmail
            </button>
          }
        />
        <div className="space-y-3 p-4">
          {gmailStatus === 'checking' && (
            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <Loader2 className="h-4 w-4 animate-spin text-[#d4af37]" aria-hidden="true" />
              <span>Checking shared Gmail connection…</span>
            </div>
          )}
          {gmailStatus === 'connected' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-500/25 bg-emerald-950/20 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>Connected and ready to send</span>
                {gmailEmail && <span className="font-mono text-white">({gmailEmail})</span>}
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => void handleDisconnectGmail()}
                  disabled={gmailBusy}
                  className={btnDanger}
                >
                  Disconnect Gmail
                </button>
              )}
            </div>
          )}
          {gmailStatus === 'not_connected' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-400/25 bg-amber-950/20 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Gmail is not connected yet. Connect Gmail before sending invitation emails.</span>
              </div>
              <button
                type="button"
                onClick={() => void handleConnectGmail()}
                disabled={gmailBusy}
                className={btnPrimary}
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Connect Gmail
              </button>
            </div>
          )}
          {gmailStatus === 'error' && (
            <div className="flex items-center gap-2 rounded-md border border-rose-500/25 bg-rose-950/20 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>Could not verify Gmail OAuth status right now. Refresh or check Edge Function configuration.</span>
            </div>
          )}
          {gmailNotice && <p className="text-xs text-amber-300">{gmailNotice}</p>}
        </div>
      </Panel>

      {loadError && (
        <Notice tone="error" title="Could not load invitation records" onDismiss={() => setLoadError('')}>
          {loadError}
        </Notice>
      )}

      {/* Strictly the 3 Team Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<EmailDepartmentKey>
          ariaLabel="Select department email workspace"
          value={activeDept}
          onChange={(next) => {
            setActiveDept(next);
            setStatusFilter('all');
            setSearchQuery('');
            setShowAddRecipient(false);
            setManualError('');
          }}
          options={EMAIL_DEPARTMENTS.map((dept) => ({
            value: dept.key,
            label: dept.tabLabel,
            icon: DEPT_ICONS[dept.key],
            count: recipientsByDept[dept.key].filter((r) => r.eligibleToInvite).length,
          }))}
        />

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/25 bg-[#d4af37]/[0.06] px-3 py-1 text-[10.5px] font-mono text-[#e2c258]">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          Shared link: {siteUrl}/signup
        </span>
      </div>

      {/* Department KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={`${activeDeptConfig.label} Accepted`}
          value={deptStats.acceptedCount}
          helper="Confirmed team members"
          icon={Users}
          tone="gold"
          loading={loading}
        />
        <StatCard
          label="Not Invited Yet"
          value={deptStats.notInvitedCount}
          helper="Ready for initial invitation"
          icon={Mail}
          tone="sky"
          loading={loading}
        />
        <StatCard
          label="Invited (Pending)"
          value={deptStats.invitedCount}
          helper="Awaiting account verification"
          icon={Clock}
          tone="amber"
          loading={loading}
        />
        <StatCard
          label="Registered Accounts"
          value={deptStats.registeredCount}
          helper={deptStats.failedCount > 0 ? `${deptStats.failedCount} failed send(s)` : 'Verified & assigned'}
          icon={UserCheck}
          tone="emerald"
          loading={loading}
        />
      </div>

      {loading && activeRecipients.length === 0 ? (
        <Panel>
          <LoadingPanel label={`Loading ${activeDeptConfig.label} recipients`} />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.95fr]">
          {/* Left Column: Recipient Management */}
          <Panel className="flex flex-col">
            <PanelHeader
              eyebrow={`${activeDeptConfig.label} roster`}
              title={`${activeDeptConfig.label} Recipients`}
              description={activeDeptConfig.subtitle}
              action={
                <button
                  type="button"
                  onClick={() => {
                    setShowAddRecipient((v) => !v);
                    setManualError('');
                  }}
                  className={btnSecondary}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add recipient
                </button>
              }
            />

            {showAddRecipient && (
              <form
                onSubmit={handleAddManualRecipient}
                className="border-b border-white/[0.06] bg-white/[0.015] p-4 space-y-3"
              >
                <p className="text-[11px] font-medium text-neutral-200">
                  Add a confirmed {activeDeptConfig.label} member directly
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="manual-rec-name" className={labelCls}>Full name</label>
                    <input
                      id="manual-rec-name"
                      type="text"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      placeholder="Full name"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-rec-email" className={labelCls}>Email</label>
                    <input
                      id="manual-rec-email"
                      type="email"
                      value={manualEmail}
                      onChange={(e) => setManualEmail(e.target.value)}
                      placeholder="member@example.com"
                      className={inputCls}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="manual-rec-section" className={labelCls}>Section (optional)</label>
                    <input
                      id="manual-rec-section"
                      type="text"
                      value={manualSection}
                      onChange={(e) => setManualSection(e.target.value)}
                      placeholder="e.g. Men / Women"
                      className={inputCls}
                    />
                  </div>
                </div>
                {manualError && <p className="text-[11px] text-rose-400">{manualError}</p>}
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={() => setShowAddRecipient(false)} className={btnGhost}>
                    Cancel
                  </button>
                  <button type="submit" className={btnPrimary}>
                    Add to {activeDeptConfig.label}
                  </button>
                </div>
              </form>
            )}

            {/* Search & Filters */}
            <div className="flex flex-col gap-3 border-b border-white/[0.06] p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${activeDeptConfig.label} name or email…`}
                    className={`${inputCls} pl-8`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={selectUninvitedOnly} className={btnSecondary}>
                    Select uninvited ({eligibleForFirstSend.length})
                  </button>
                  <button type="button" onClick={selectAllEligible} className={btnGhost}>
                    Select all eligible
                  </button>
                  {selectedEmails.length > 0 && (
                    <button type="button" onClick={() => setDeptSelection([])} className={btnGhost}>
                      Clear ({selectedEmails.length})
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by invitation status">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'not_invited', label: 'Not Invited' },
                    { id: 'invited', label: 'Invited' },
                    { id: 'registered', label: 'Registered' },
                    { id: 'failed', label: 'Failed' },
                  ] as const
                ).map((item) => {
                  const active = statusFilter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStatusFilter(item.id)}
                      className={cx(
                        'rounded-md border px-2.5 py-1 text-[10.5px] font-medium transition-colors',
                        active
                          ? 'border-[#d4af37]/40 bg-[#d4af37]/15 text-[#e2c258]'
                          : 'border-white/[0.08] bg-white/[0.02] text-neutral-400 hover:text-neutral-200',
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipients Table */}
            {filteredRecipients.length === 0 ? (
              <EmptyState
                icon={Users}
                title={`No ${activeDeptConfig.label} recipients match this filter`}
                description="Accepted applicants for this team appear here automatically, or you can add a recipient directly."
              />
            ) : (
              <div className="wm-scroll max-h-[480px] divide-y divide-white/[0.06] overflow-y-auto">
                {filteredRecipients.map((rec) => {
                  const checked = selectedEmails.includes(rec.email);
                  const selectable = rec.eligibleToInvite && rec.invitationStatus !== 'registered';
                  return (
                    <div
                      key={rec.key}
                      className={cx(
                        'flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors',
                        checked ? 'bg-[#d4af37]/[0.06]' : 'hover:bg-white/[0.02]',
                      )}
                    >
                      <label
                        className={cx(
                          'flex min-w-0 flex-1 items-start gap-3',
                          selectable ? 'cursor-pointer' : 'cursor-default opacity-75',
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!selectable || sending}
                          onChange={() => toggleRecipient(rec.email)}
                          className="mt-1 h-4 w-4 rounded border-white/20 bg-[#101013] accent-[#d4af37]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[12.5px] font-medium text-white">
                              {rec.fullName}
                            </span>
                            {rec.section && (
                              <span className="rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[9.5px] font-mono uppercase text-neutral-300">
                                {rec.section}
                              </span>
                            )}
                            {!rec.eligibleToInvite && (
                              <span className="rounded border border-amber-400/20 bg-amber-400/[0.06] px-1.5 py-0.5 text-[9.5px] text-amber-300">
                                Application: {rec.applicationStatus}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">{rec.email}</p>
                          {rec.errorMessage && (
                            <p className="mt-1 text-[10.5px] text-rose-300">{rec.errorMessage}</p>
                          )}
                        </div>
                      </label>

                      <div className="flex shrink-0 items-center gap-2">
                        {renderInvitationBadge(rec.invitationStatus)}
                        {rec.eligibleToInvite &&
                          (rec.invitationStatus === 'invited' || rec.invitationStatus === 'failed') && (
                            <button
                              type="button"
                              onClick={() => setResendTarget(rec)}
                              disabled={sending || gmailStatus !== 'connected'}
                              className={btnGhost}
                              title="Revoke previous token and resend invitation"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              Resend
                            </button>
                          )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* Right Column: Composer & Preview & Dispatch */}
          <Panel className="flex flex-col">
            <PanelHeader
              eyebrow="Email editor"
              title={`Compose ${activeDeptConfig.label} Invitation`}
              description="Each email automatically receives a unique single-use token pointing to the shared /signup registration page."
              action={
                <button
                  type="button"
                  onClick={() =>
                    setDrafts((prev) => ({
                      ...prev,
                      [activeDept]: {
                        subject: activeDeptConfig.defaultSubject,
                        body: activeDeptConfig.defaultBody,
                      },
                    }))
                  }
                  className={btnGhost}
                >
                  Reset template
                </button>
              }
            />

            <div className="space-y-4 p-4 sm:p-5">
              <div>
                <label htmlFor="email-subject" className={labelCls}>
                  Subject
                </label>
                <input
                  id="email-subject"
                  type="text"
                  maxLength={200}
                  value={activeDraft.subject}
                  onChange={(e) => updateDraft('subject', e.target.value)}
                  className={inputCls}
                  placeholder="Email subject line"
                />
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="email-body" className="text-[10px] font-medium uppercase tracking-[0.16em] text-neutral-400">
                    Email Body
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['{name}', '{department}', '{section}', '{registration_link}'] as const).map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => insertPlaceholder(token)}
                        className="rounded border border-white/[0.1] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-300 transition-colors hover:border-[#d4af37]/40 hover:text-[#e2c258]"
                      >
                        {token}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  id="email-body"
                  rows={11}
                  maxLength={12000}
                  value={activeDraft.body}
                  onChange={(e) => updateDraft('body', e.target.value)}
                  className={`${inputCls} resize-y font-sans leading-relaxed`}
                />
                <p className="mt-1.5 text-[10.5px] text-neutral-400">
                  If <code className="font-mono text-[#e2c258]">{'{registration_link}'}</code> is removed, each recipient’s single-use shared link (<code className="font-mono">{siteUrl}/signup?token=…</code>) is appended automatically before sending.
                </p>
              </div>

              {/* Duplicate protection notice */}
              <div className="rounded-md border border-white/[0.08] bg-white/[0.02] px-3 py-2.5 text-[11px] leading-relaxed text-neutral-400">
                <strong className="text-neutral-200">Duplicate &amp; Department Guard:</strong> Already-registered members are always skipped automatically. Recipients who were already invited are skipped during batch send unless you click <strong className="text-neutral-200">Resend</strong> on their row.
              </div>

              {sending && (
                <div className="flex items-center gap-2.5 rounded-md border border-[#d4af37]/30 bg-[#d4af37]/10 px-3.5 py-3 text-xs text-[#f1d98c]">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>{sendProgressText || 'Dispatching emails…'}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-4">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className={btnSecondary}
                >
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  Preview email
                </button>

                <button
                  type="button"
                  disabled={
                    sending ||
                    selectedRecipientObjects.length === 0 ||
                    gmailStatus !== 'connected' ||
                    !activeDraft.subject.trim() ||
                    !activeDraft.body.trim()
                  }
                  onClick={() => setConfirmSendOpen(true)}
                  className={btnPrimary}
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Send to {selectedRecipientObjects.length} selected
                </button>
              </div>
            </div>
          </Panel>
        </div>
      )}

      {/* Batch Results Summary */}
      {batchReport && batchReport.department === activeDept && (
        <Panel className="border-[#d4af37]/25">
          <PanelHeader
            eyebrow="Latest dispatch"
            title={`${activeDeptConfig.label} Send Report`}
            description={`Sent: ${batchReport.sent} · Skipped: ${batchReport.skipped} · Failed: ${batchReport.failed}`}
            action={
              <button type="button" onClick={() => setBatchReport(null)} className={btnGhost}>
                Dismiss
              </button>
            }
          />
          <div className="divide-y divide-white/[0.06]">
            {batchReport.results.map((item) => (
              <div key={`${item.email}:${item.status}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 text-xs">
                <div>
                  <span className="font-medium text-white">{item.name}</span>
                  <span className="ml-2 font-mono text-neutral-400">{item.email}</span>
                </div>
                <div className="flex items-center gap-2">
                  {item.reason && <span className="text-[11px] text-neutral-400">{item.reason}</span>}
                  <span
                    className={cx(
                      'rounded-full border px-2 py-0.5 text-[10px] uppercase',
                      item.status === 'sent'
                        ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                        : item.status === 'failed'
                        ? 'border-rose-400/25 bg-rose-400/10 text-rose-300'
                        : 'border-white/10 bg-white/5 text-neutral-300',
                    )}
                  >
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {/* Sent Email History for Active Department */}
      <Panel>
        <PanelHeader
          eyebrow={`${activeDeptConfig.label} audit log`}
          title={`Sent Email History · ${activeDeptConfig.label}`}
          description="Real Gmail dispatch log for this department, including resend markers and error diagnostics."
          action={
            <span className="text-[10.5px] font-mono text-neutral-400">
              {activeHistory.length} record{activeHistory.length === 1 ? '' : 's'}
            </span>
          }
        />

        {activeHistory.length === 0 ? (
          <EmptyState
            icon={Mail}
            title={`No ${activeDeptConfig.label} emails logged yet`}
            description="Sent and failed invitation emails for this department will appear here with timestamps and delivery status."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="border-b border-white/[0.07] text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-400">
                <tr>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {activeHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-white/[0.015]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-neutral-100">{item.recipient_name || item.recipient_email}</p>
                      <p className="font-mono text-[10.5px] text-neutral-400">{item.recipient_email}</p>
                      {item.error_message && (
                        <p className="mt-1 text-[10.5px] text-rose-300">{item.error_message}</p>
                      )}
                    </td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-neutral-300">{item.subject}</td>
                    <td className="px-4 py-3">
                      <span className="rounded border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] uppercase text-neutral-300">
                        {item.is_resend ? 'Resend' : 'Invitation'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cx(
                          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase',
                          item.status === 'sent'
                            ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300'
                            : item.status === 'failed'
                            ? 'border-rose-400/25 bg-rose-400/10 text-rose-300'
                            : 'border-amber-400/25 bg-amber-400/10 text-amber-300',
                        )}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[10.5px] text-neutral-400">
                      {formatDateTime(item.sent_at || item.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Email Preview Modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Email Preview"
        eyebrow={`${activeDeptConfig.label} invitation preview`}
        description={`Sample rendering for ${previewSample.recipientName} (${previewSample.recipientEmail})`}
        size="lg"
        footer={
          <button type="button" onClick={() => setPreviewOpen(false)} className={btnSecondary}>
            Close preview
          </button>
        }
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-[#d4af37]/30 bg-[#070709] p-5">
            <div className="h-[2px] w-full bg-gradient-to-r from-[#9b7b22] via-[#e2c258] to-[#9b7b22]" />
            <div className="pt-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#d4af37]">
                WEST MUN 2027 · {getDepartmentLabel(activeDept, previewSample.section)}
              </p>
              <h3 className="mt-2 text-lg font-semibold text-white">{previewSample.subject}</h3>
              <pre className="mt-4 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-neutral-200">
                {previewSample.body}
              </pre>
              <div className="mt-6">
                <span className="inline-block rounded-md bg-[#d4af37] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
                  Verify Email &amp; Create Account
                </span>
              </div>
              <p className="mt-5 border-t border-white/[0.08] pt-3 text-[11px] text-neutral-500">
                Shared registration destination: <span className="font-mono text-neutral-300">{siteUrl}/signup?token=…</span>
              </p>
            </div>
          </div>
        </div>
      </Modal>

      {/* Confirm Bulk Send */}
      <ConfirmDialog
        open={confirmSendOpen}
        onClose={() => {
          if (!sending) setConfirmSendOpen(false);
        }}
        onConfirm={() => void executeSendBatch(selectedRecipientObjects, { resend: false })}
        title={`Send ${activeDeptConfig.label} invitations?`}
        confirmLabel={`Send ${selectedRecipientObjects.length} email${selectedRecipientObjects.length === 1 ? '' : 's'}`}
        tone="gold"
        busy={sending}
        description={
          <div className="space-y-2">
            <p>
              Dispatch personalized single-use invitations via <strong className="text-white">{gmailEmail || 'Gmail'}</strong> to{' '}
              <strong className="text-white">{selectedRecipientObjects.length}</strong> selected recipient(s) in{' '}
              <strong className="text-[#e2c258]">{activeDeptConfig.label}</strong>.
            </p>
            <p className="text-[11px] text-neutral-400">
              Recipients who have already registered or already have an active invitation will be safely skipped.
            </p>
          </div>
        }
      />

      {/* Confirm Resend Single Invitation */}
      <ConfirmDialog
        open={Boolean(resendTarget)}
        onClose={() => {
          if (!sending) setResendTarget(null);
        }}
        onConfirm={() => {
          if (resendTarget) {
            void executeSendBatch([resendTarget], { resend: true });
          }
        }}
        title="Resend team invitation?"
        confirmLabel="Revoke old link & resend"
        tone="gold"
        busy={sending}
        description={
          resendTarget ? (
            <div className="space-y-2">
              <p>
                Send a fresh single-use invitation to <strong className="text-white">{resendTarget.fullName}</strong>{' '}
                (<span className="font-mono text-neutral-200">{resendTarget.email}</span>) for{' '}
                <strong className="text-[#e2c258]">{activeDeptConfig.label}</strong>?
              </p>
              <p className="text-[11px] text-neutral-400">
                Any previously sent unused invitation link for this recipient will be immediately revoked for security.
              </p>
            </div>
          ) : null
        }
      />

      {toast && <Toast message={toast.message} tone={toast.tone} onDismiss={() => setToast(null)} />}
    </div>
  );
};
