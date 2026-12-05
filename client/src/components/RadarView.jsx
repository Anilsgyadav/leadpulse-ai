import React from 'react';
import {
  Archive,
  Clock,
  ExternalLink,
  Flame,
  Globe,
  Mail,
  Search,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { COUNTRIES, formatTimeAgo, getCountryMeta, getLocalBusinessStatus, isWithin24Hours } from '../api.js';

const SERVICES = ['ALL', 'Web Dev', 'Shopify', 'WordPress', 'Meta Ads', 'Social Media', 'SEO', 'Full Digital Marketing'];

function ScoreBadge({ score }) {
  const cls =
    score >= 8
      ? 'border-orange-200 bg-orange-50 text-orange-700'
      : score >= 6
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : 'border-slate-200 bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>
      <Flame className="h-3 w-3" /> {score}/10
    </span>
  );
}

export default function RadarView({
  leads,
  filters,
  setFilters,
  onSelectLead,
  onArchiveLead,
  onPurgeOldLeads,
  onScanNow,
  isScanning,
  onGoCapture,
}) {
  const [contactOnly, setContactOnly] = React.useState(true);
  const displayedLeads = contactOnly
    ? leads.filter((l) => Boolean(l.contact_info || l.audit_data?.phones?.length))
    : leads;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Search Shopify, WordPress, Meta Ads, Dubai..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={filters.sortBy || 'latest'}
          onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="latest">Latest First</option>
          <option value="hottest">Highest Score First</option>
        </select>

        <select
          value={filters.country}
          onChange={(e) => setFilters((f) => ({ ...f, country: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Countries</option>
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} &mdash; {c.name}
            </option>
          ))}
          <option value="GLOBAL">Global / Unspecified</option>
        </select>

        <select
          value={filters.service}
          onChange={(e) => setFilters((f) => ({ ...f, service: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          {SERVICES.map((s) => (
            <option key={s} value={s}>
              {s === 'ALL' ? 'All Services' : s}
            </option>
          ))}
        </select>

        <select
          value={filters.minScore}
          onChange={(e) => setFilters((f) => ({ ...f, minScore: e.target.value }))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="">All Scores</option>
          <option value="6">Score 6+</option>
          <option value="7">Hot 7+</option>
          <option value="8">Super Hot 8+</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={contactOnly}
            onChange={(e) => setContactOnly(e.target.checked)}
            className="h-3.5 w-3.5 accent-indigo-600"
          />
          With Email / Phone Only
        </label>

        <button
          onClick={onPurgeOldLeads}
          title="Remove uncontacted leads older than 7 days"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
        >
          <Trash2 className="h-3.5 w-3.5 text-slate-400" />
          Clean Old
        </button>
      </div>

      {/* Empty State */}
      {!displayedLeads.length ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <Sparkles className="mb-3 h-10 w-10 text-indigo-500" />
          <h3 className="text-base font-semibold text-slate-900">No fresh matching leads right now</h3>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Click <strong>Scan Live Leads</strong> to pull the newest requirements from Reddit, Hacker News &amp; Remote Boards, or paste a post in Quick Capture.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              onClick={onScanNow}
              disabled={isScanning}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {isScanning ? 'Scanning Sources...' : 'Scan Live Sources Now'}
            </button>
            <button
              onClick={onGoCapture}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Zap className="h-4 w-4 text-amber-500" /> Quick Capture / Audit URL
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedLeads.map((lead) => {
            const cMeta = getCountryMeta(lead.country);
            const { isBusinessHours, timeLabel } = getLocalBusinessStatus(cMeta.tz);
            const postedAt = lead.posted_at || lead.created_at;
            const fresh24h = isWithin24Hours(postedAt);

            return (
              <div
                key={lead.id}
                onClick={() => onSelectLead(lead.id)}
                className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-4.5 shadow-2xs transition hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ScoreBadge score={lead.hotness_score} />
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      <span className={`h-1.5 w-1.5 rounded-full ${isBusinessHours ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                      {cMeta.code}
                      {cMeta.code !== 'GLOBAL' && (
                        <span className="font-normal text-slate-500">
                          &bull; {isBusinessHours ? 'Open' : timeLabel}
                        </span>
                      )}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {lead.source_label}
                    </span>
                    {fresh24h && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-200">
                        Fresh
                      </span>
                    )}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {formatTimeAgo(postedAt)}
                  </span>
                </div>

                <h3 className="mt-2.5 line-clamp-2 text-sm font-semibold text-slate-900 group-hover:text-indigo-600">
                  {lead.title}
                </h3>

                {lead.ai_summary && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {lead.ai_summary}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {(lead.services_needed || []).map((srv) => (
                    <span
                      key={srv}
                      className="rounded-lg border border-indigo-100 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                    >
                      {srv}
                    </span>
                  ))}
                  {lead.budget_signal && (
                    <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Budget: {lead.budget_signal}
                    </span>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <div className="flex items-center gap-3 text-slate-500">
                    {lead.contact_info && (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <Mail className="h-3.5 w-3.5" /> {lead.contact_info}
                      </span>
                    )}
                    {lead.website_url && (
                      <span className="inline-flex items-center gap-1 font-medium text-cyan-700">
                        <Globe className="h-3.5 w-3.5" /> Website
                      </span>
                    )}
                    {!lead.contact_info && !lead.website_url && (
                      <span>{lead.company_or_author || 'Direct post reply'}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {lead.source_url && (
                      <a
                        href={lead.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700 hover:bg-slate-50"
                      >
                        Post <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      onClick={() => onSelectLead(lead.id)}
                      className="rounded-lg bg-indigo-600 px-3 py-1 font-semibold text-white hover:bg-indigo-700"
                    >
                      Pitch &amp; Track
                    </button>
                    <button
                      onClick={() => onArchiveLead(lead.id)}
                      title="Archive lead"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
