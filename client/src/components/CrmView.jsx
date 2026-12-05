import React, { useState } from 'react';
import { BellRing, CalendarClock, Columns3, ExternalLink, Table2 } from 'lucide-react';
import { formatTimeAgo, getCountryMeta, PIPELINE_STAGES } from '../api.js';

export default function CrmView({ leads, onSelectLead, onStatusChange }) {
  const [viewMode, setViewMode] = useState('table');
  const [dueOnly, setDueOnly] = useState(false);

  const dueCount = leads.filter((l) => l.status === 'followup_due').length;
  const visibleLeads = dueOnly ? leads.filter((l) => l.status === 'followup_due') : leads;

  return (
    <div className="space-y-4">
      {/* Top CRM Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-bold text-slate-900">Outreach Pipeline &amp; Follow-Up Tracker</h2>
          <button
            onClick={() => setDueOnly((d) => !d)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              dueOnly
                ? 'border-amber-400 bg-amber-100 text-amber-900'
                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            {dueOnly ? 'Showing Follow-Ups Due Only' : `Follow-Ups Due Today (${dueCount})`}
          </button>
        </div>

        <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" /> Detailed Table
          </button>
          <button
            onClick={() => setViewMode('kanban')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Columns3 className="h-3.5 w-3.5" /> Kanban Board
          </button>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Lead &amp; Source</th>
                <th className="px-3 py-3">Country</th>
                <th className="px-3 py-3">Stage</th>
                <th className="px-3 py-3">Approached Via</th>
                <th className="px-3 py-3">Follow-Up Step</th>
                <th className="px-3 py-3">Next Reminder</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleLeads.map((lead) => {
                const cMeta = getCountryMeta(lead.country);
                const stageMeta = PIPELINE_STAGES.find((s) => s.id === lead.status) || PIPELINE_STAGES[0];
                return (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead.id)}
                    className="cursor-pointer transition hover:bg-slate-50"
                  >
                    <td className="max-w-xs px-4 py-3">
                      <div className="font-semibold text-slate-900 line-clamp-1">{lead.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {lead.source_label} &bull; Score {lead.hotness_score}/10
                        {lead.contact_info ? ` • ${lead.contact_info}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-slate-700">{cMeta.code}</td>
                    <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={lead.status}
                        onChange={(e) => onStatusChange(lead.id, e.target.value)}
                        className={`rounded-lg border px-2 py-1 text-[11px] font-semibold focus:outline-none ${stageMeta.color}`}
                      >
                        {PIPELINE_STAGES.map((st) => (
                          <option key={st.id} value={st.id} className="bg-white text-slate-900">
                            {st.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-3 text-slate-700">
                      {lead.approach_channel ? (
                        <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                          {lead.approach_channel}
                        </span>
                      ) : (
                        <span className="text-slate-400">Not yet</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {lead.followup_step > 0 ? `Step #${lead.followup_step}` : '—'}
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {lead.next_followup_at ? (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                          <CalendarClock className="h-3.5 w-3.5" />
                          {new Date(lead.next_followup_at).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {lead.last_approached_at ? `Sent ${formatTimeAgo(lead.last_approached_at)}` : '—'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center gap-1.5">
                        {lead.source_url && (
                          <a
                            href={lead.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-slate-900"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => onSelectLead(lead.id)}
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                        >
                          Open Timeline
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!visibleLeads.length && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No leads in this view yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-4">
          {PIPELINE_STAGES.filter((s) => s.id !== 'archived').map((stage) => {
            const colLeads = visibleLeads.filter((l) => l.status === stage.id);
            return (
              <div
                key={stage.id}
                className="w-72 shrink-0 rounded-2xl border border-slate-200 bg-slate-100/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${stage.color}`}>
                    {stage.label}
                  </span>
                  <span className="text-xs font-bold text-slate-500">{colLeads.length}</span>
                </div>
                <div className="space-y-2.5">
                  {colLeads.map((lead) => {
                    const cMeta = getCountryMeta(lead.country);
                    return (
                      <div
                        key={lead.id}
                        onClick={() => onSelectLead(lead.id)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition hover:border-indigo-300"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="font-medium">
                            {cMeta.code} &bull; {lead.source_label}
                          </span>
                          <span className="font-bold text-orange-600">{lead.hotness_score}/10</span>
                        </div>
                        <div className="mt-1.5 line-clamp-2 text-xs font-semibold text-slate-900">
                          {lead.title}
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <span className="font-medium text-indigo-600">
                            {lead.approach_channel ? `Via ${lead.approach_channel}` : 'Uncontacted'}
                          </span>
                          {lead.next_followup_at && (
                            <span className="font-medium text-amber-700">
                              Due {new Date(lead.next_followup_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {!colLeads.length && (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white/50 p-4 text-center text-[11px] text-slate-400">
                      Empty stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
