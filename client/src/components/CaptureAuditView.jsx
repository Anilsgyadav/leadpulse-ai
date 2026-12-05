import React, { useState } from 'react';
import { CheckCircle2, Globe, PlusCircle, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { api, COUNTRIES } from '../api.js';

export default function CaptureAuditView({ onLeadAdded, onOpenLead }) {
  const [captureText, setCaptureText] = useState('');
  const [captureSourceLabel, setCaptureSourceLabel] = useState('LinkedIn Post');
  const [captureUrl, setCaptureUrl] = useState('');
  const [captureAuthor, setCaptureAuthor] = useState('');
  const [captureCountry, setCaptureCountry] = useState('AUTO');
  const [capturing, setCapturing] = useState(false);
  const [captureMsg, setCaptureMsg] = useState('');

  const [auditUrl, setAuditUrl] = useState('');
  const [auditCompany, setAuditCompany] = useState('');
  const [auditCountry, setAuditCountry] = useState('GLOBAL');
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState(null);
  const [auditError, setAuditError] = useState('');

  const [bulkUrls, setBulkUrls] = useState('');
  const [bulkCountry, setBulkCountry] = useState('UAE');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkResults, setBulkResults] = useState(null);
  const [bulkError, setBulkError] = useState('');

  async function handleQuickCapture(e) {
    e.preventDefault();
    if (!captureText.trim()) return;
    setCapturing(true);
    setCaptureMsg('');
    try {
      const res = await api.captureLead({
        text: captureText,
        source_label: captureSourceLabel,
        source_url: captureUrl,
        company_or_author: captureAuthor,
        country_override: captureCountry,
      });
      setCaptureText('');
      setCaptureUrl('');
      setCaptureAuthor('');
      setCaptureMsg('Lead qualified with AI & saved to your Hot Radar!');
      onLeadAdded?.(res.lead);
      if (res.lead?.id) onOpenLead?.(res.lead.id);
    } catch (err) {
      setCaptureMsg(`Error: ${err.message}`);
    } finally {
      setCapturing(false);
    }
  }

  async function handleRunAudit(saveAsLead = false) {
    if (!auditUrl.trim()) return;
    setAuditing(true);
    setAuditError('');
    try {
      const res = await api.auditProspect({
        url: auditUrl,
        company_name: auditCompany,
        country: auditCountry,
        saveAsLead,
      });
      setAuditResult(res);
      if (saveAsLead && res.lead) {
        onLeadAdded?.(res.lead);
        onOpenLead?.(res.lead.id);
      }
    } catch (err) {
      setAuditError(err.message);
    } finally {
      setAuditing(false);
    }
  }

  async function handleBulkAudit(e) {
    e.preventDefault();
    if (!bulkUrls.trim()) return;
    setBulkBusy(true);
    setBulkError('');
    setBulkResults(null);
    try {
      const res = await api.bulkAuditProspects({ urlsText: bulkUrls, country: bulkCountry });
      setBulkResults(res.results || []);
      setBulkUrls('');
      onLeadAdded?.();
    } catch (err) {
      setBulkError(err.message);
    } finally {
      setBulkBusy(false);
    }
  }

  return (
    <div className="space-y-5">
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Quick Capture Card */}
      <form
        onSubmit={handleQuickCapture}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600 ring-1 ring-amber-200">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">1-Click Quick Capture</h2>
            <p className="text-xs text-slate-500">
              LinkedIn, Facebook Group, X (Twitter), ya WhatsApp par koi requirement dikhe? Yahan paste karein &mdash; AI details, contact, score &amp; 3 pitches turant bana dega.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Platform</label>
            <select
              value={captureSourceLabel}
              onChange={(e) => setCaptureSourceLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option>LinkedIn Post</option>
              <option>Facebook Group</option>
              <option>X / Twitter</option>
              <option>Upwork / Freelancer</option>
              <option>WhatsApp / Referral</option>
              <option>Instagram</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Country</label>
            <select
              value={captureCountry}
              onChange={(e) => setCaptureCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="AUTO">Auto-Detect from Post</option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} &mdash; {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            value={captureAuthor}
            onChange={(e) => setCaptureAuthor(e.target.value)}
            placeholder="Client Name / Company (optional)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <input
            type="url"
            value={captureUrl}
            onChange={(e) => setCaptureUrl(e.target.value)}
            placeholder="Post / Profile URL (optional)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <textarea
          rows={6}
          required
          value={captureText}
          onChange={(e) => setCaptureText(e.target.value)}
          placeholder="Paste the exact post here... e.g. 'Looking for an experienced Shopify + Meta Ads agency in Melbourne to scale our skincare store. Budget AUD 3k/mo...'"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
        />

        {captureMsg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            {captureMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={capturing}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {capturing ? 'Qualifying & Writing Pitches...' : 'Extract Lead + Generate Pitches'}
        </button>
      </form>

      {/* Website & Meta Pixel Audit Card */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-600 ring-1 ring-cyan-200">
            <Globe className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Prospect Website &amp; Meta Pixel Auditor</h2>
            <p className="text-xs text-slate-500">
              Meta Ads Library ya Google Maps se kisi business ki website yahan daalein &mdash; speed, SSL, Meta Pixel, Google Tag &amp; email extract karke instant audit pitch banayein!
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            value={auditUrl}
            onChange={(e) => setAuditUrl(e.target.value)}
            placeholder="https://brandwebsite.com"
            className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none"
          />
          <select
            value={auditCountry}
            onChange={(e) => setAuditCountry(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none"
          >
            <option value="GLOBAL">Country</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} &mdash; {c.name}
              </option>
            ))}
          </select>
        </div>

        <input
          type="text"
          value={auditCompany}
          onChange={(e) => setAuditCompany(e.target.value)}
          placeholder="Brand / Business Name (optional)"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-cyan-500 focus:bg-white focus:outline-none"
        />

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => handleRunAudit(false)}
            disabled={auditing}
            className="flex-1 rounded-xl border border-cyan-200 bg-cyan-50 py-2.5 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 disabled:opacity-60"
          >
            {auditing ? 'Auditing...' : 'Run Free Audit'}
          </button>
          <button
            type="button"
            onClick={() => handleRunAudit(true)}
            disabled={auditing}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-600 py-2.5 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-60"
          >
            <PlusCircle className="h-4 w-4" />
            Audit &amp; Save as Hot Lead
          </button>
        </div>

        {auditError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {auditError}
          </div>
        )}

        {auditResult?.audit && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">{auditResult.audit.domain}</span>
              <span className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-bold text-orange-700">
                Opportunity {auditResult.audit.opportunityScore}/10
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className={`rounded-md px-2 py-0.5 font-medium ${auditResult.audit.hasMetaPixel ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
                {auditResult.audit.hasMetaPixel ? 'Meta Pixel Active' : 'Meta Pixel Missing'}
              </span>
              <span className={`rounded-md px-2 py-0.5 font-medium ${auditResult.audit.hasGoogleTag ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                {auditResult.audit.hasGoogleTag ? 'Google Tag Active' : 'Google Tag Missing'}
              </span>
              <span className="rounded-md bg-slate-200/70 px-2 py-0.5 font-medium text-slate-700">
                {auditResult.audit.responseTimeMs} ms
              </span>
              <span className="rounded-md bg-slate-200/70 px-2 py-0.5 font-medium text-slate-700">
                {(auditResult.audit.techStack || []).join(', ')}
              </span>
            </div>

            {auditResult.audit.emails?.length > 0 && (
              <div className="flex items-center gap-1.5 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Emails Found: {auditResult.audit.emails.join(', ')}
              </div>
            )}

            <ul className="space-y-1 text-slate-700">
              {auditResult.audit.findings.map((f, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>

    {/* Bulk Brand Website Email & Audit Importer */}
    <form onSubmit={handleBulkAudit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Bulk Brand Website Email &amp; Audit Importer (No Bidding)</h2>
          <p className="text-xs text-slate-500">
            Meta Ads Library ya Google Maps se Australia, Dubai, UK, Canada, US ki 10&ndash;15 brand websites paste karein &mdash; system sabka <strong>MX-verified email + Meta Pixel audit + custom pitch</strong> nikal kar Hot Radar mein save kar dega!
          </p>
        </div>
        <select
          value={bulkCountry}
          onChange={(e) => setBulkCountry(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none"
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} &mdash; {c.name}
            </option>
          ))}
          <option value="GLOBAL">Global</option>
        </select>
      </div>

      <textarea
        rows={4}
        value={bulkUrls}
        onChange={(e) => setBulkUrls(e.target.value)}
        placeholder={"https://brandone.com.au\nhttps://luxeskindubai.ae\nhttps://ukclinic.co.uk"}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
      />

      {bulkError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{bulkError}</div>
      )}

      {bulkResults && (
        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
          {bulkResults.map((r, i) => (
            <div key={i} className="flex items-center justify-between">
              <span className="font-medium text-slate-800">{r.domain || r.url}</span>
              {r.ok ? (
                <span className="font-semibold text-emerald-700">
                  {r.email ? `✓ Verified: ${r.email}` : 'Saved (no public email on site)'}
                </span>
              ) : (
                <span className="text-red-600">{r.error}</span>
              )}
            </div>
          ))}
        </div>
      )}

      <button
        type="submit"
        disabled={bulkBusy}
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        <Sparkles className="h-4 w-4" />
        {bulkBusy ? 'Auditing & Verifying Emails...' : 'Audit Websites & Find Verified Emails'}
      </button>
    </form>
    </div>
  );
}
