import { getSettings, purgeStaleUncontactedLeads, refreshDueFollowups } from '../db.js';
import { runFullLeadScan } from '../collectors/index.js';

let scanTimer = null;
let followupTimer = null;
let isScanning = false;
let lastScanAt = null;
let lastScanSummary = null;

export function getSchedulerStatus() {
  const settings = getSettings();
  return {
    isScanning,
    autoScanEnabled: Boolean(settings.auto_scan_enabled),
    intervalMinutes: Number(settings.scan_interval_minutes || 5),
    lastScanAt,
    lastScanSummary,
  };
}

export async function triggerScanNow() {
  if (isScanning) {
    return { skipped: true, reason: 'Scan already in progress' };
  }
  isScanning = true;
  try {
    const settings = getSettings();
    refreshDueFollowups();
    purgeStaleUncontactedLeads(settings.max_lead_age_days || 7);
    const summary = await runFullLeadScan();
    lastScanAt = new Date().toISOString();
    lastScanSummary = summary;
    return { skipped: false, summary };
  } finally {
    isScanning = false;
  }
}

export function stopScheduler() {
  if (scanTimer) {
    clearInterval(scanTimer);
    scanTimer = null;
  }
  if (followupTimer) {
    clearInterval(followupTimer);
    followupTimer = null;
  }
}

export function restartScheduler() {
  stopScheduler();

  // Promote due follow-ups every 5 minutes
  followupTimer = setInterval(() => {
    refreshDueFollowups();
  }, 5 * 60 * 1000);
  followupTimer.unref?.();

  const settings = getSettings();
  if (!settings.auto_scan_enabled) return;

  const mins = Math.max(2, Number(settings.scan_interval_minutes || 5));
  scanTimer = setInterval(() => {
    triggerScanNow().catch((err) => console.error('[Scheduler] Scan error:', err.message));
  }, mins * 60 * 1000);
  scanTimer.unref?.();
}
