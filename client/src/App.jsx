import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import AnalyticsView from './components/AnalyticsView.jsx';
import CaptureAuditView from './components/CaptureAuditView.jsx';
import CrmView from './components/CrmView.jsx';
import LeadDrawer from './components/LeadDrawer.jsx';
import RadarView from './components/RadarView.jsx';
import SettingsView from './components/SettingsView.jsx';
import TopBar from './components/TopBar.jsx';

export default function App() {
  const [activeTab, setActiveTab] = useState('radar');
  const [leads, setLeads] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [scheduler, setScheduler] = useState(null);
  const [dailyGoal, setDailyGoal] = useState(10);
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [toast, setToast] = useState(null);

  const [filters, setFilters] = useState({
    country: 'ALL',
    service: 'ALL',
    minScore: '',
    search: '',
    sortBy: 'latest',
  });

  const showToast = useCallback((message, type = 'ok') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [leadsRes, analyticsRes, settingsRes] = await Promise.all([
        api.getLeads(activeTab === 'radar' ? { ...filters, status: 'new' } : { sortBy: 'latest' }),
        api.getAnalytics(),
        api.getSettings(),
      ]);
      setLeads(leadsRes.leads || []);
      setScheduler(analyticsRes.scheduler || leadsRes.scheduler);
      setAnalytics(analyticsRes.analytics);
      setDailyGoal(Number(settingsRes.settings?.daily_approach_goal || 10));
    } catch (err) {
      showToast(err.message, 'err');
    }
  }, [activeTab, filters, showToast]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    const id = setInterval(refreshData, 60000);
    return () => clearInterval(id);
  }, [refreshData]);

  async function handleScanNow() {
    setIsScanning(true);
    try {
      const res = await api.scanNow();
      if (res.skipped) {
        showToast(res.reason || 'Scan already running', 'ok');
      } else {
        const s = res.summary || {};
        showToast(
          `Scan complete: ${s.newLeads || 0} fresh leads found (${s.hotLeads || 0} hot)!`,
          'ok'
        );
      }
      await refreshData();
    } catch (err) {
      showToast(err.message, 'err');
    } finally {
      setIsScanning(false);
    }
  }

  async function handlePurgeOldLeads() {
    try {
      const res = await api.purgeStaleLeads(7);
      showToast(`Cleaned ${res.removed || 0} old leads!`);
      await refreshData();
    } catch (err) {
      showToast(err.message, 'err');
    }
  }

  async function handleArchiveLead(id) {
    await api.updateLead(id, { status: 'archived' });
    showToast('Lead archived');
    refreshData();
  }

  async function handleStatusChange(id, status) {
    await api.updateLead(id, { status });
    refreshData();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        analytics={analytics}
        scheduler={scheduler}
        isScanning={isScanning}
        onScanNow={handleScanNow}
        dailyGoal={dailyGoal}
      />

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
            toast.type === 'err'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-indigo-200 bg-white text-slate-900'
          }`}
        >
          {toast.message}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'radar' && (
          <RadarView
            leads={leads}
            filters={filters}
            setFilters={setFilters}
            onSelectLead={(id) => setSelectedLeadId(id)}
            onArchiveLead={handleArchiveLead}
            onPurgeOldLeads={handlePurgeOldLeads}
            onScanNow={handleScanNow}
            isScanning={isScanning}
            onGoCapture={() => setActiveTab('capture')}
          />
        )}

        {activeTab === 'crm' && (
          <CrmView
            leads={leads}
            onSelectLead={(id) => setSelectedLeadId(id)}
            onStatusChange={handleStatusChange}
          />
        )}

        {activeTab === 'capture' && (
          <CaptureAuditView
            onLeadAdded={() => refreshData()}
            onOpenLead={(id) => setSelectedLeadId(id)}
          />
        )}

        {activeTab === 'analytics' && <AnalyticsView analytics={analytics} />}

        {activeTab === 'settings' && <SettingsView onSaved={refreshData} />}
      </main>

      <LeadDrawer
        leadId={selectedLeadId}
        onClose={() => setSelectedLeadId(null)}
        onLeadUpdated={() => refreshData()}
        onLeadDeleted={() => refreshData()}
      />
    </div>
  );
}
