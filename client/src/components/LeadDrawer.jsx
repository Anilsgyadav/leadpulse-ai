import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Globe,
  History,
  Mail,
  MessageCircle,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api, formatTimeAgo, getCountryMeta, PIPELINE_STAGES } from '../api.js';

const CHANNELS = ['Email', 'WhatsApp', 'LinkedIn DM', 'Reddit DM', 'X DM', 'Freelancer Bid', 'Call'];
const ANGLES = ['Full Digital Marketing', 'Web Dev', 'Shopify', 'Meta Ads', 'Social Media', 'SEO'];

function extractSubjectAndBody(rawPitch = '', fallbackTitle = '') {
  const match = rawPitch.match(/^Subject:\s*(.+?)(?:\r?\n){1,2}([\s\S]*)$/i);
  if (match) {
    return { subject: match[1].trim(), body: match[2].trim() };
  }
  return {
    subject: `Quick idea for ${fallbackTitle.slice(0, 65)}`,
    body: rawPitch,
  };
}

export default function LeadDrawer({ leadId, onClose, onLeadUpdated, onLeadDeleted }) {
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState('Email');
  const [angle, setAngle] = useState('Full Digital Marketing');
  const [toEmail, setToEmail] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [draftMessage, setDraftMessage] = useState('');
  const [approachNote, setApproachNote] = useState('');
  const [followupDays, setFollowupDays] = useState('2');
  const [activityNote, setActivityNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [verifiedEmailMeta, setVerifiedEmailMeta] = useState(null);

  useEffect(() => {
    if (!leadId) return;
    setLoading(true);
    setError('');
    setSuccessMsg('');
    setVerifiedEmailMeta(null);
    api
      .getLead(leadId)
      .then((res) => {
        const l = res.lead;
        setLead(l);
        const initialCh = l.approach_channel || 'Email';
        setChannel(initialCh);

        const contact = l.contact_info || '';
        setToEmail(contact.includes('@') ? contact : '');
        setWhatsappNumber(
          (!contact.includes('@') && /\d{7,}/.test(contact) ? contact : '') ||
            l.audit_data?.phones?.[0] ||
            ''
        );

        const raw = l.ai_pitch_email || l.ai_pitch_dm || '';
        const parsed = extractSubjectAndBody(raw, l.title || 'your requirement');
        setEmailSubject(parsed.subject);
        setDraftMessage(initialCh === 'Email' ? parsed.body : raw);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [leadId]);

  if (!leadId) return null;

  function syncDraftForChannel(ch, currentLead) {
    setChannel(ch);
    setError('');
    setSuccessMsg('');
    if (!currentLead) return;
    if (ch === 'WhatsApp') {
      setDraftMessage(currentLead.ai_pitch_whatsapp || currentLead.ai_pitch_dm || '');
    } else if (ch === 'Email') {
      const parsed = extractSubjectAndBody(
        currentLead.ai_pitch_email || currentLead.ai_pitch_dm || '',
        currentLead.title || ''
      );
      setEmailSubject(parsed.subject);
      setDraftMessage(parsed.body);
    } else {
      setDraftMessage(currentLead.ai_pitch_dm || currentLead.ai_pitch_email || '');
    }
  }

  async function handleGeneratePitch(isFollowup = false) {
    if (!lead) return;
    setBusy(isFollowup ? 'followup' : 'pitch');
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.generatePitch(lead.id, { channel, angle, isFollowup });
      if (channel === 'Email') {
        const parsed = extractSubjectAndBody(res.pitch, lead.title || '');
        setEmailSubject(parsed.subject);
        setDraftMessage(parsed.body);
      } else {
        setDraftMessage(res.pitch);
      }
      setLead(res.lead);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }

  async function handleCopyPitch() {
    const full = channel === 'Email' && emailSubject ? `Subject: ${emailSubject}\n\n${draftMessage}` : draftMessage;
    await navigator.clipboard.writeText(full || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleSendDirectEmail() {
    if (!lead) return;
    setBusy('send-email');
    setError('');
    setSuccessMsg('');
    try {
      const isFollowup = ['approached', 'followup_due', 'replied'].includes(lead.status);
      const res = await api.sendEmailOutreach(lead.id, {
        to: toEmail,
        subject: emailSubject,
        body: draftMessage,
        note: approachNote,
        followup_days: followupDays === 'none' ? null : Number(followupDays),
        is_followup: isFollowup,
      });
      setLead(res.lead);
      setApproachNote('');
      setSuccessMsg(`Email sent directly to ${toEmail} & follow-up scheduled!`);
      onLeadUpdated?.(res.lead);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function handleSendWhatsApp() {
    if (!lead) return;
    const digits = whatsappNumber.replace(/[^\d]/g, '');
    if (digits.length < 8) {
      setError('Please enter a valid WhatsApp number with country code (e.g. +971501234567 or +61412345678).');
      return;
    }
    setBusy('whatsapp');
    setError('');
    setSuccessMsg('');

    const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(draftMessage || '')}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');

    try {
      const isFollowup = ['approached', 'followup_due', 'replied'].includes(lead.status);
      if (!lead.contact_info) {
        await api.updateLead(lead.id, { contact_info: whatsappNumber.trim() });
      }
      const res = await api.approachLead(lead.id, {
        channel: 'WhatsApp',
        message_sent: draftMessage,
        note: approachNote || `Sent via WhatsApp to ${whatsappNumber.trim()}`,
        followup_days: followupDays === 'none' ? null : Number(followupDays),
        is_followup: isFollowup,
      });
      setLead(res.lead);
      setApproachNote('');
      setSuccessMsg(`WhatsApp opened for ${whatsappNumber.trim()} & logged in timeline!`);
      onLeadUpdated?.(res.lead);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function handleLogApproach(e) {
    e.preventDefault();
    if (!lead) return;
    setBusy('approach');
    setError('');
    setSuccessMsg('');
    try {
      const isFollowup = ['approached', 'followup_due', 'replied'].includes(lead.status);
      const msgToSave =
        channel === 'Email' && emailSubject ? `Subject: ${emailSubject}\n\n${draftMessage}` : draftMessage;
      const res = await api.approachLead(lead.id, {
        channel,
        message_sent: msgToSave,
        note: approachNote,
        followup_days: followupDays === 'none' ? null : Number(followupDays),
        is_followup: isFollowup,
      });
      setLead(res.lead);
      setApproachNote('');
      setSuccessMsg('Approach saved & follow-up reminder scheduled!');
      onLeadUpdated?.(res.lead);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!lead || !activityNote.trim()) return;
    setBusy('note');
    try {
      const res = await api.addActivity(lead.id, {
        type: 'note',
        channel,
        note: activityNote.trim(),
      });
      setLead(res.lead);
      setActivityNote('');
      onLeadUpdated?.(res.lead);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function handleStatusChange(newStatus) {
    if (!lead) return;
    const res = await api.updateLead(lead.id, { status: newStatus });
    setLead(res.lead);
    onLeadUpdated?.(res.lead);
  }

  async function handleFindVerifiedEmail() {
    if (!lead) return;
    const targetUrl =
      lead.website_url ||
      window.prompt('Enter the prospect/company website URL (e.g. https://brand.com) to find & MX-verify their email:');
    if (!targetUrl) return;
    setBusy('find-email');
    setError('');
    setSuccessMsg('');
    try {
      const res = await api.findVerifiedEmail(lead.id, targetUrl);
      setLead(res.lead);
      if (res.result?.bestEmail) {
        setToEmail(res.result.bestEmail);
        setVerifiedEmailMeta(res.result);
        setSuccessMsg(`100% MX-Verified Email found: ${res.result.bestEmail} (Mail server: ${res.result.mxHost})`);
        onLeadUpdated?.(res.lead);
      } else {
        setError(`No public email published on ${res.result?.domain || 'that site'}. Try Open Post or LinkedIn/WhatsApp.`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function handleAuditWebsite() {
    if (!lead) return;
    const target = lead.website_url || window.prompt('Enter prospect website URL to audit:');
    if (!target) return;
    setBusy('audit');
    setError('');
    try {
      const res = await api.auditLead(lead.id, target);
      setLead(res.lead);
      if (res.lead?.contact_info?.includes('@') && !toEmail) {
        setToEmail(res.lead.contact_info);
      }
      onLeadUpdated?.(res.lead);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function handleDelete() {
    if (!lead || !window.confirm('Delete this lead permanently?')) return;
    await api.deleteLead(lead.id);
    onLeadDeleted?.(lead.id);
    onClose();
  }

  const cMeta = getCountryMeta(lead?.country);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
          <div className="min-w-0">
            {lead ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-bold text-orange-700">
                    <Flame className="h-3 w-3" /> {lead.hotness_score}/10
                  </span>
                  <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-slate-700">
                    {cMeta.code} &mdash; {cMeta.name}
                  </span>
                  <span className="text-slate-600">{lead.source_label}</span>
                  <span className="text-slate-400">&bull; {formatTimeAgo(lead.posted_at || lead.created_at)}</span>
                </div>
                <h2 className="mt-2 text-base font-bold text-slate-900">{lead.title}</h2>
              </>
            ) : (
              <h2 className="text-base font-bold text-slate-900">Loading lead...</h2>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/50 p-5">
          {loading && <div className="text-sm text-slate-500">Loading details...</div>}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              {successMsg}
            </div>
          )}

          {lead && !loading && (
            <>
              {/* Stage & Quick Links */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Pipeline Stage:</span>
                  <select
                    value={lead.status}
                    onChange={(e) => handleStatusChange(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                  >
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {lead.source_url && (
                    <a
                      href={lead.source_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Open Post <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    onClick={handleAuditWebsite}
                    disabled={busy === 'audit'}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-800 hover:bg-cyan-100"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {busy === 'audit' ? 'Auditing...' : 'Audit Website'}
                  </button>
                  <button
                    onClick={handleDelete}
                    className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:text-red-600"
                    title="Delete lead"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Requirement Summary & Contact */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500">Author / Company:</span>{' '}
                    <span className="font-semibold text-slate-900">{lead.company_or_author || 'Unknown'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Contact:</span>{' '}
                    <span className="font-semibold text-emerald-700">{lead.contact_info || 'Enter email/phone below'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Website:</span>{' '}
                    <span className="font-semibold text-cyan-700">{lead.website_url || 'Not mentioned'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Budget Signal:</span>{' '}
                    <span className="font-semibold text-amber-700">{lead.budget_signal || 'Not specified'}</span>
                  </div>
                </div>
                {lead.raw_text && (
                  <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <summary className="cursor-pointer font-semibold text-slate-600 hover:text-slate-900">
                      View Original Requirement Post
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-700">{lead.raw_text}</p>
                  </details>
                )}
              </div>

              {/* Audit Findings */}
              {lead.audit_data && (
                <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-cyan-900">
                      Website &amp; Meta Pixel Audit ({lead.audit_data.domain})
                    </span>
                    <span className="text-slate-600">
                      {lead.audit_data.responseTimeMs} ms &bull; {(lead.audit_data.techStack || []).join(', ')}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className={`rounded-md px-2 py-0.5 font-medium ${lead.audit_data.hasMetaPixel ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                      {lead.audit_data.hasMetaPixel ? 'Meta Pixel Found' : 'Meta Pixel Missing'}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 font-medium ${lead.audit_data.hasGoogleTag ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {lead.audit_data.hasGoogleTag ? 'Google Tag Found' : 'Google Tag Missing'}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 font-medium ${lead.audit_data.isHttps ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                      {lead.audit_data.isHttps ? 'HTTPS OK' : 'No HTTPS'}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-1 text-slate-700">
                    {(lead.audit_data.findings || []).map((f, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  {lead.audit_data.socials?.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-cyan-200/70 pt-2.5">
                      <span className="font-semibold text-cyan-900">Company Socials:</span>
                      {lead.audit_data.socials.map((soc, i) => (
                        <a
                          key={i}
                          href={soc}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md border border-cyan-200 bg-white px-2 py-0.5 text-[11px] font-medium text-cyan-800 hover:bg-cyan-100"
                        >
                          {soc.replace(/^https?:\/\/(?:www\.)?/i, '').split('/')[0]} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Direct Outreach Studio */}
              <form onSubmit={handleLogApproach} className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Direct Email, WhatsApp &amp; Pitch Studio
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleGeneratePitch(false)}
                      disabled={Boolean(busy)}
                      className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      {busy === 'pitch' ? 'Writing...' : 'Fresh AI Pitch'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGeneratePitch(true)}
                      disabled={Boolean(busy)}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      {busy === 'followup' ? 'Writing...' : 'AI Follow-Up'}
                    </button>
                  </div>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Channel</label>
                    <select
                      value={channel}
                      onChange={(e) => syncDraftForChannel(e.target.value, lead)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    >
                      {CHANNELS.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Service Hook</label>
                    <select
                      value={angle}
                      onChange={(e) => setAngle(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    >
                      {ANGLES.map((ag) => (
                        <option key={ag} value={ag}>
                          {ag}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Follow-Up Reminder</label>
                    <select
                      value={followupDays}
                      onChange={(e) => setFollowupDays(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    >
                      <option value="2">In 2 Days</option>
                      <option value="3">In 3 Days</option>
                      <option value="5">In 5 Days</option>
                      <option value="7">In 7 Days</option>
                      <option value="none">No Reminder</option>
                    </select>
                  </div>
                </div>

                {/* Channel-specific Direct Recipient Fields */}
                {channel === 'Email' && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-[11px] font-semibold text-slate-600">Prospect To Email</label>
                          <button
                            type="button"
                            onClick={handleFindVerifiedEmail}
                            disabled={Boolean(busy)}
                            className="text-[11px] font-semibold text-indigo-600 hover:underline disabled:opacity-50"
                          >
                            {busy === 'find-email' ? 'Verifying...' : '🔍 Auto-Find & Verify Email'}
                          </button>
                        </div>
                        <input
                          type="email"
                          value={toEmail}
                          onChange={(e) => setToEmail(e.target.value)}
                          placeholder="client@company.com"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Email Subject</label>
                        <input
                          type="text"
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          placeholder="Quick idea for your project"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>
                    {verifiedEmailMeta?.bestEmail && (
                      <div className="text-[11px] font-medium text-emerald-700">
                        ✓ MX-Verified Deliverable Domain ({verifiedEmailMeta.mxHost})
                      </div>
                    )}
                  </div>
                )}

                {channel === 'WhatsApp' && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                    <label className="mb-1 block text-[11px] font-semibold text-emerald-900">
                      Client WhatsApp Number (with country code: +971..., +61..., +44..., +1...)
                    </label>
                    <input
                      type="text"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="+971 50 123 4567"
                      className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <textarea
                  rows={6}
                  value={draftMessage}
                  onChange={(e) => setDraftMessage(e.target.value)}
                  placeholder="Write or generate the exact message you're sending..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />

                <input
                  type="text"
                  value={approachNote}
                  onChange={(e) => setApproachNote(e.target.value)}
                  placeholder="Optional note (e.g. Quoted USD 1,200, sent Loom video)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyPitch}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy Message'}
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {channel === 'Email' && (
                      <button
                        type="button"
                        onClick={handleSendDirectEmail}
                        disabled={Boolean(busy)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {busy === 'send-email' ? 'Sending Email...' : 'Send Email Directly'}
                      </button>
                    )}

                    {channel === 'WhatsApp' && (
                      <button
                        type="button"
                        onClick={handleSendWhatsApp}
                        disabled={Boolean(busy)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        {busy === 'whatsapp' ? 'Opening...' : 'Send via WhatsApp & Log'}
                      </button>
                    )}

                    <button
                      type="submit"
                      disabled={Boolean(busy)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                        channel === 'Email' || channel === 'WhatsApp'
                          ? 'border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                      }`}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {busy === 'approach' ? 'Saving...' : 'Log Approach Only'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Quick Note + Activity Timeline */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <History className="h-4 w-4 text-emerald-600" />
                  Outreach History &amp; Follow-Up Timeline
                </div>

                <form onSubmit={handleAddNote} className="flex gap-2">
                  <input
                    type="text"
                    value={activityNote}
                    onChange={(e) => setActivityNote(e.target.value)}
                    placeholder="Log reply or update (e.g. Client replied on WhatsApp, call on Friday)..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy === 'note'}
                    className="rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-200"
                  >
                    Add Update
                  </button>
                </form>

                <div className="space-y-2.5 pt-1">
                  {(lead.activities || []).length === 0 ? (
                    <p className="text-xs text-slate-400">No outreach logged yet. Send your first pitch above!</p>
                  ) : (
                    lead.activities.map((act) => (
                      <div key={act.id} className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs">
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {act.type.toUpperCase()} {act.channel ? `via ${act.channel}` : ''}
                          </span>
                          <span>{formatTimeAgo(act.created_at)}</span>
                        </div>
                        {act.note && <p className="mt-1 text-slate-800">{act.note}</p>}
                        {act.message_sent && (
                          <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 font-sans text-[11px] text-slate-700">
                            {act.message_sent}
                          </pre>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
