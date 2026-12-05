async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getLeads: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
    return request(`/api/leads?${qs.toString()}`);
  },
  getLead: (id) => request(`/api/leads/${id}`),
  updateLead: (id, patch) => request(`/api/leads/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteLead: (id) => request(`/api/leads/${id}`, { method: 'DELETE' }),
  purgeStaleLeads: (maxAgeDays = 7) =>
    request('/api/leads/purge-stale', { method: 'POST', body: JSON.stringify({ maxAgeDays }) }),
  approachLead: (id, payload) =>
    request(`/api/leads/${id}/approach`, { method: 'POST', body: JSON.stringify(payload) }),
  sendEmailOutreach: (id, payload) =>
    request(`/api/leads/${id}/send-email`, { method: 'POST', body: JSON.stringify(payload) }),
  addActivity: (id, payload) =>
    request(`/api/leads/${id}/activity`, { method: 'POST', body: JSON.stringify(payload) }),
  generatePitch: (id, payload) =>
    request(`/api/leads/${id}/pitch`, { method: 'POST', body: JSON.stringify(payload) }),
  auditLead: (id, url) =>
    request(`/api/leads/${id}/audit`, { method: 'POST', body: JSON.stringify({ url }) }),
  findVerifiedEmail: (id, url) =>
    request(`/api/leads/${id}/find-email`, { method: 'POST', body: JSON.stringify({ url }) }),
  captureLead: (payload) =>
    request('/api/capture', { method: 'POST', body: JSON.stringify(payload) }),
  auditProspect: (payload) =>
    request('/api/audit-prospect', { method: 'POST', body: JSON.stringify(payload) }),
  bulkAuditProspects: (payload) =>
    request('/api/bulk-audit', { method: 'POST', body: JSON.stringify(payload) }),
  scanNow: () => request('/api/scan', { method: 'POST' }),
  getAnalytics: () => request('/api/analytics'),
  getSettings: () => request('/api/settings'),
  saveSettings: (payload) =>
    request('/api/settings', { method: 'PUT', body: JSON.stringify(payload) }),
  sendTestEmail: (payload) =>
    request('/api/settings/test-email', { method: 'POST', body: JSON.stringify(payload) }),
};

export const COUNTRIES = [
  { code: 'UAE', name: 'Dubai / UAE', tz: 'Asia/Dubai' },
  { code: 'IN', name: 'India', tz: 'Asia/Kolkata' },
  { code: 'SG', name: 'Singapore', tz: 'Asia/Singapore' },
  { code: 'ID', name: 'Indonesia', tz: 'Asia/Jakarta' },
  { code: 'TH', name: 'Thailand', tz: 'Asia/Bangkok' },
  { code: 'MY', name: 'Malaysia', tz: 'Asia/Kuala_Lumpur' },
  { code: 'JP', name: 'Japan', tz: 'Asia/Tokyo' },
  { code: 'CN', name: 'China', tz: 'Asia/Shanghai' },
  { code: 'RU', name: 'Russia', tz: 'Europe/Moscow' },
  { code: 'EG', name: 'Egypt', tz: 'Africa/Cairo' },
  { code: 'ZA', name: 'South Africa', tz: 'Africa/Johannesburg' },
  { code: 'BR', name: 'Brazil', tz: 'America/Sao_Paulo' },
  { code: 'AR', name: 'Argentina', tz: 'America/Argentina/Buenos_Aires' },
  { code: 'US', name: 'USA / North America', tz: 'America/New_York' },
  { code: 'CA', name: 'Canada', tz: 'America/Toronto' },
  { code: 'UK', name: 'UK', tz: 'Europe/London' },
  { code: 'EU', name: 'Europe', tz: 'Europe/Berlin' },
  { code: 'AU', name: 'Australia', tz: 'Australia/Sydney' },
];

export const PIPELINE_STAGES = [
  { id: 'new', label: 'New Hot', color: 'border-orange-200 bg-orange-50 text-orange-700' },
  { id: 'approached', label: 'Approached', color: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  { id: 'followup_due', label: 'Follow-Up Due', color: 'border-amber-200 bg-amber-50 text-amber-800' },
  { id: 'replied', label: 'Replied', color: 'border-cyan-200 bg-cyan-50 text-cyan-800' },
  { id: 'call_booked', label: 'Call Booked', color: 'border-violet-200 bg-violet-50 text-violet-700' },
  { id: 'won', label: 'Won Client', color: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  { id: 'archived', label: 'Archived', color: 'border-slate-200 bg-slate-100 text-slate-600' },
];

export function getCountryMeta(code) {
  return (
    COUNTRIES.find((c) => c.code === code) || {
      code: 'GLOBAL',
      name: 'Global',
      tz: 'UTC',
    }
  );
}

export function getLocalBusinessStatus(tz) {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);
    const hour24 = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour: '2-digit',
        hour12: false,
      }).format(now)
    );
    const isBusinessHours = hour24 >= 8 && hour24 < 19;
    return { timeLabel: parts, isBusinessHours };
  } catch {
    return { timeLabel: '--:--', isBusinessHours: true };
  }
}

export function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const ts = new Date(dateStr.endsWith('Z') || dateStr.includes('+') ? dateStr : `${dateStr}Z`).getTime();
  if (Number.isNaN(ts)) return dateStr;
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function isWithin24Hours(dateStr) {
  if (!dateStr) return false;
  const ts = new Date(dateStr.endsWith('Z') || dateStr.includes('+') ? dateStr : `${dateStr}Z`).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 24 * 60 * 60 * 1000;
}
