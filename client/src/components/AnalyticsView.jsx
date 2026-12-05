import React from 'react';
import { Activity, Award, Flame, Globe2, MessageSquare } from 'lucide-react';
import { formatTimeAgo, getCountryMeta } from '../api.js';

export default function AnalyticsView({ analytics }) {
  if (!analytics) return null;

  const statusMap = Object.fromEntries((analytics.byStatus || []).map((r) => [r.status, r.count]));
  const totalLeads = (analytics.byStatus || []).reduce((acc, r) => acc + r.count, 0);
  const wonCount = statusMap.won || 0;
  const engagedCount = (statusMap.replied || 0) + (statusMap.call_booked || 0) + wonCount;

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Qualified Leads</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalLeads}</div>
          <div className="mt-1 text-[11px] font-medium text-orange-600">{analytics.hotNewCount || 0} hot uncontacted</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Approached Today</span>
            <Activity className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{analytics.approachedToday || 0}</div>
          <div className="mt-1 text-[11px] font-medium text-amber-700">{analytics.dueFollowups || 0} follow-ups due now</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Replies &amp; Calls</span>
            <MessageSquare className="h-4 w-4 text-cyan-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{engagedCount}</div>
          <div className="mt-1 text-[11px] text-slate-500">{statusMap.call_booked || 0} calls booked</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Clients Won</span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{wonCount}</div>
          <div className="mt-1 text-[11px] text-slate-500">Keep following up Day 2 &amp; Day 5!</div>
        </div>
      </div>

      {/* Country & Source Breakdown */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Globe2 className="h-4 w-4 text-indigo-600" />
            Performance by Country
          </div>
          <div className="space-y-2 text-xs">
            {(analytics.byCountry || []).map((row) => {
              const cMeta = getCountryMeta(row.country);
              return (
                <div
                  key={row.country}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <span className="font-semibold text-slate-800">
                    {cMeta.code} &mdash; {cMeta.name}
                  </span>
                  <div className="flex items-center gap-4 text-slate-600">
                    <span>{row.total} leads</span>
                    <span className="font-medium text-cyan-700">{row.engaged} replies</span>
                    <span className="font-semibold text-emerald-700">{row.won} won</span>
                  </div>
                </div>
              );
            })}
            {!analytics.byCountry?.length && (
              <p className="text-slate-400">Run your first scan to see country analytics.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="mb-3 text-sm font-bold text-slate-900">Source &amp; Channel Breakdown</div>
          <div className="space-y-2 text-xs">
            {(analytics.bySource || []).map((row) => (
              <div
                key={row.source}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <span className="font-semibold uppercase text-slate-800">{row.source}</span>
                <div className="flex items-center gap-4 text-slate-600">
                  <span>{row.total} total</span>
                  <span className="font-medium text-orange-600">{row.hot} hot</span>
                  <span className="font-medium text-emerald-700">{row.engaged} engaged</span>
                </div>
              </div>
            ))}
            {(analytics.byChannel || []).length > 0 && (
              <div className="pt-2">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Outreach Channel Reply Rates
                </div>
                {analytics.byChannel.map((ch) => (
                  <div
                    key={ch.channel}
                    className="mb-1.5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                  >
                    <span className="font-medium text-indigo-700">{ch.channel}</span>
                    <span className="text-slate-600">
                      {ch.replied}/{ch.total} replied ({Math.round((ch.replied / Math.max(1, ch.total)) * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Scan Logs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="mb-3 text-sm font-bold text-slate-900">Recent Live Scanner Activity</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Fetched</th>
                <th className="py-2 pr-3">New Leads</th>
                <th className="py-2 pr-3">Hot (Alert)</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(analytics.recentLogs || []).map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-3 font-medium text-slate-800">{log.source}</td>
                  <td className="py-2 pr-3 text-slate-600">{log.fetched_count}</td>
                  <td className="py-2 pr-3 text-slate-600">{log.new_leads_count}</td>
                  <td className="py-2 pr-3 font-semibold text-orange-600">{log.hot_leads_count}</td>
                  <td className="py-2 pr-3">
                    {log.status === 'ok' ? (
                      <span className="font-medium text-emerald-700">OK</span>
                    ) : (
                      <span className="text-red-600 break-all" title={log.error_message}>
                        Error: {log.error_message?.slice(0, 140)}
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-slate-400">{formatTimeAgo(log.created_at)}</td>
                </tr>
              ))}
              {!analytics.recentLogs?.length && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-400">
                    No scan logs yet. Click &ldquo;Scan Live Leads&rdquo; in the top bar!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
