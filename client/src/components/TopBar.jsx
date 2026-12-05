import React, { useEffect, useState } from 'react';
import { BarChart3, Clock, Flame, Kanban, Radar, RefreshCw, Settings, Zap } from 'lucide-react';
import { COUNTRIES, getLocalBusinessStatus } from '../api.js';

const TABS = [
  { id: 'radar', label: 'Hot Radar', icon: Flame },
  { id: 'crm', label: 'Outreach & Follow-Ups', icon: Kanban },
  { id: 'capture', label: 'Quick Capture & Audit', icon: Zap },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Alerts & Settings', icon: Settings },
];

export default function TopBar({
  activeTab,
  setActiveTab,
  analytics,
  scheduler,
  isScanning,
  onScanNow,
  dailyGoal = 10,
}) {
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(id);
  }, []);

  const approachedToday = analytics?.approachedToday || 0;
  const dueFollowups = analytics?.dueFollowups || 0;
  const hotNewCount = analytics?.hotNewCount || 0;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 shadow-sm shadow-indigo-600/25">
              <Radar className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900">LeadPulse AI</h1>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  {scheduler?.autoScanEnabled ? `Auto-Scan ${scheduler.intervalMinutes}m` : 'Manual Scan'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                International Lead Radar &bull; AU &bull; CA &bull; UAE &bull; UK &bull; US
              </p>
            </div>
          </div>

          {/* World Business Hours Strip */}
          <div className="hidden xl:flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
            <Clock className="mr-1 h-3.5 w-3.5 text-slate-400" />
            {COUNTRIES.slice(0, 6).map((c) => {
              const { timeLabel, isBusinessHours } = getLocalBusinessStatus(c.tz);
              return (
                <div
                  key={c.code}
                  title={`${c.name}: ${isBusinessHours ? 'Business Hours (Best time to reach out)' : 'Off-hours'}`}
                  className="flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-xs"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${isBusinessHours ? 'bg-emerald-500' : 'bg-slate-300'}`}
                  />
                  <span className="font-semibold text-slate-700">{c.code}</span>
                  <span className="text-slate-500">{timeLabel}</span>
                </div>
              );
            })}
          </div>

          {/* Right Status + Scan Now */}
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
              <span className="text-slate-500">Today:</span>
              <span className="font-semibold text-slate-900">
                {approachedToday}/{dailyGoal}
              </span>
              <span className="text-slate-300">|</span>
              <button
                onClick={() => setActiveTab('crm')}
                className="font-semibold text-amber-700 hover:underline"
              >
                {dueFollowups} Follow-Ups Due
              </button>
            </div>

            <button
              onClick={onScanNow}
              disabled={isScanning}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              {isScanning ? 'Scanning...' : 'Scan Live Leads'}
            </button>
          </div>
        </div>

        {/* Clean Underline Tabs */}
        <nav className="mt-3 flex items-center gap-1 overflow-x-auto">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {tab.id === 'radar' && hotNewCount > 0 && (
                  <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">
                    {hotNewCount}
                  </span>
                )}
                {tab.id === 'crm' && dueFollowups > 0 && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    {dueFollowups}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
