import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_SETTINGS = {
  ai_provider: process.env.AI_PROVIDER || 'builtin', // 'gemini' | 'groq' | 'openai' | 'builtin'
  gemini_api_key: process.env.GEMINI_API_KEY || '',
  gemini_model: 'gemini-2.5-flash',
  groq_api_key: process.env.GROQ_API_KEY || '',
  groq_model: 'llama-3.3-70b-versatile',
  openai_api_key: process.env.OPENAI_API_KEY || '',
  openai_model: 'gpt-4o-mini',
  agency_name: 'Shruti Ghule — Web & Digital Growth',
  agency_services: 'Web Development, Shopify, WordPress, Meta Ads, Social Media Marketing & Full Funnel Growth',
  email_signature: 'Best Regards,\nShruti Ghule\n+918356077430',

  alerts_enabled: false,
  min_alert_score: 7,
  auto_outreach_enabled: false,
  min_auto_outreach_score: 7,
  max_auto_emails_per_day: 20,
  smtp_host: process.env.SMTP_HOST || 'smtp.gmail.com',
  smtp_port: Number(process.env.SMTP_PORT || 587),
  smtp_user: process.env.SMTP_USER || '',
  smtp_pass: process.env.SMTP_PASS || '',
  alert_to_email: process.env.ALERT_TO_EMAIL || '',
  telegram_bot_token: '',
  telegram_chat_id: '',
  discord_webhook_url: '',
  daily_digest_enabled: false,

  auto_scan_enabled: true,
  enable_freelancer_bidding: false,
  require_contact_only: true,
  strict_target_countries: true,
  scan_interval_minutes: 5,
  max_lead_age_days: 7,
  daily_approach_goal: 10,
  target_countries: ['AU', 'CA', 'UAE', 'UK', 'US'],
  reddit_subreddits: [
    'forhire',
    'freelance_forhire',
    'smallbusiness',
    'shopify',
    'ecommerce',
    'entrepreneur',
    'dubai',
    'UKPersonalFinance',
  ],
  custom_rss_urls: [],
  google_cse_api_key: '',
  google_cse_cx: '',
  serper_api_key: process.env.SERPER_API_KEY || '',
  reddit_client_id: process.env.REDDIT_CLIENT_ID || '',
  reddit_client_secret: process.env.REDDIT_CLIENT_SECRET || '',
  keywords: [
    'web developer',
    'full-stack',
    'frontend',
    'web design',
    'website',
    'shopify',
    'wordpress',
    'landing page',
    'meta ads',
    'facebook ads',
    'instagram ads',
    'paid media',
    'media buyer',
    'campaign manager',
    'social media',
    'digital marketing',
    'performance marketing',
    'marketing manager',
    'seo',
    'ecommerce',
  ],
};

let dbInstance = null;

/**
 * Initialize SQLite database (or custom path for tests) and ensure schema + defaults exist.
 */
export function initDb(dbPath = process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'leadpulse.db')) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      external_id TEXT UNIQUE,
      source TEXT NOT NULL,
      source_label TEXT NOT NULL,
      source_url TEXT,
      title TEXT NOT NULL,
      raw_text TEXT,
      company_or_author TEXT,
      contact_info TEXT,
      website_url TEXT,
      country TEXT DEFAULT 'GLOBAL',
      services_needed TEXT DEFAULT '[]',
      hotness_score INTEGER DEFAULT 5,
      is_buyer INTEGER DEFAULT 1,
      urgency_reason TEXT,
      budget_signal TEXT,
      ai_summary TEXT,
      ai_pitch_email TEXT,
      ai_pitch_dm TEXT,
      ai_pitch_whatsapp TEXT,
      audit_data TEXT,
      status TEXT DEFAULT 'new',
      approach_channel TEXT,
      last_approached_at TEXT,
      next_followup_at TEXT,
      followup_step INTEGER DEFAULT 0,
      alert_sent INTEGER DEFAULT 0,
      posted_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
    CREATE INDEX IF NOT EXISTS idx_leads_country ON leads(country);
    CREATE INDEX IF NOT EXISTS idx_leads_score ON leads(hotness_score);
    CREATE INDEX IF NOT EXISTS idx_leads_followup ON leads(next_followup_at);

    CREATE TABLE IF NOT EXISTS activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      channel TEXT,
      message_sent TEXT,
      note TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_activities_lead ON activities(lead_id);

    CREATE TABLE IF NOT EXISTS scan_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      fetched_count INTEGER DEFAULT 0,
      new_leads_count INTEGER DEFAULT 0,
      hot_leads_count INTEGER DEFAULT 0,
      status TEXT NOT NULL,
      error_message TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(key, JSON.stringify(val));
  }

  dbInstance = db;
  return db;
}

export function getDb() {
  if (!dbInstance) {
    return initDb();
  }
  return dbInstance;
}

function parseJsonSafe(str, fallback) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

export function hydrateLead(row) {
  if (!row) return null;
  return {
    ...row,
    is_buyer: Boolean(row.is_buyer),
    alert_sent: Boolean(row.alert_sent),
    services_needed: parseJsonSafe(row.services_needed, []),
    audit_data: parseJsonSafe(row.audit_data, null),
  };
}

export function getSettings() {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const result = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    result[row.key] = parseJsonSafe(row.value, DEFAULT_SETTINGS[row.key]);
  }
  return result;
}

export function updateSettings(patch) {
  const db = getDb();
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const [key, val] of Object.entries(patch)) {
    if (key in DEFAULT_SETTINGS) {
      upsert.run(key, JSON.stringify(val));
    }
  }
  return getSettings();
}

export function insertLeadIfNew(lead) {
  const db = getDb();
  const existing = db.prepare('SELECT id FROM leads WHERE external_id = ?').get(lead.external_id);
  if (existing) {
    return { inserted: false, lead: getLeadById(existing.id) };
  }

  const stmt = db.prepare(`
    INSERT INTO leads (
      external_id, source, source_label, source_url, title, raw_text,
      company_or_author, contact_info, website_url, country, services_needed,
      hotness_score, is_buyer, urgency_reason, budget_signal, ai_summary,
      ai_pitch_email, ai_pitch_dm, ai_pitch_whatsapp, audit_data,
      status, posted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const info = stmt.run(
    lead.external_id,
    lead.source,
    lead.source_label || lead.source,
    lead.source_url || '',
    lead.title,
    lead.raw_text || '',
    lead.company_or_author || '',
    lead.contact_info || '',
    lead.website_url || '',
    lead.country || 'GLOBAL',
    JSON.stringify(lead.services_needed || []),
    Number(lead.hotness_score || 5),
    lead.is_buyer === false ? 0 : 1,
    lead.urgency_reason || '',
    lead.budget_signal || '',
    lead.ai_summary || '',
    lead.ai_pitch_email || '',
    lead.ai_pitch_dm || '',
    lead.ai_pitch_whatsapp || '',
    lead.audit_data ? JSON.stringify(lead.audit_data) : null,
    lead.status || 'new',
    lead.posted_at || new Date().toISOString()
  );

  return { inserted: true, lead: getLeadById(Number(info.lastInsertRowid)) };
}

export function getLeadById(id) {
  const db = getDb();
  const row = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  if (!row) return null;
  const activities = db
    .prepare('SELECT * FROM activities WHERE lead_id = ? ORDER BY datetime(created_at) DESC, id DESC')
    .all(id);
  return { ...hydrateLead(row), activities };
}

export function listLeads({
  country,
  service,
  status,
  minScore,
  search,
  buyersOnly = true,
  dueFollowupOnly = false,
  sortBy = 'latest',
  limit = 150,
} = {}) {
  const db = getDb();
  const clauses = [];
  const params = [];

  if (buyersOnly) {
    clauses.push('is_buyer = 1');
  }
  if (country && country !== 'ALL') {
    clauses.push('country = ?');
    params.push(country);
  }
  if (status && status !== 'ALL') {
    clauses.push('status = ?');
    params.push(status);
  }
  if (minScore) {
    clauses.push('hotness_score >= ?');
    params.push(Number(minScore));
  }
  if (service && service !== 'ALL') {
    clauses.push('services_needed LIKE ?');
    params.push(`%${service}%`);
  }
  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    clauses.push('(title LIKE ? OR raw_text LIKE ? OR company_or_author LIKE ? OR ai_summary LIKE ?)');
    params.push(q, q, q, q);
  }
  if (dueFollowupOnly) {
    clauses.push("(status = 'followup_due' OR (status = 'approached' AND next_followup_at IS NOT NULL AND datetime(next_followup_at) <= datetime('now')))");
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const orderClause =
    sortBy === 'hottest'
      ? 'ORDER BY hotness_score DESC, datetime(COALESCE(posted_at, created_at)) DESC'
      : 'ORDER BY datetime(COALESCE(posted_at, created_at)) DESC, hotness_score DESC';

  const rows = db
    .prepare(
      `SELECT * FROM leads ${where} ${orderClause} LIMIT ?`
    )
    .all(...params, Number(limit));

  return rows.map(hydrateLead);
}

/**
 * Remove old uncontacted auto-scanned leads so the radar stays fresh.
 */
export function purgeStaleUncontactedLeads(maxAgeDays = 7) {
  const db = getDb();
  const days = Math.max(1, Number(maxAgeDays || 7));
  const info = db
    .prepare(
      `DELETE FROM leads
       WHERE status = 'new'
         AND source NOT IN ('manual', 'audit')
         AND (
           datetime(COALESCE(posted_at, created_at)) < datetime('now', ?)
           OR lower(title) LIKE '%who wants to be hired%'
         )`
    )
    .run(`-${days} days`);
  return info.changes;
}

export function updateLead(id, patch) {
  const db = getDb();
  const existing = db.prepare('SELECT * FROM leads WHERE id = ?').get(id);
  if (!existing) return null;

  const allowed = [
    'status',
    'country',
    'contact_info',
    'website_url',
    'hotness_score',
    'approach_channel',
    'last_approached_at',
    'next_followup_at',
    'followup_step',
    'alert_sent',
    'ai_pitch_email',
    'ai_pitch_dm',
    'ai_pitch_whatsapp',
    'audit_data',
    'services_needed',
  ];

  const sets = [];
  const values = [];
  for (const key of allowed) {
    if (key in patch) {
      sets.push(`${key} = ?`);
      if (key === 'audit_data' || key === 'services_needed') {
        values.push(patch[key] ? JSON.stringify(patch[key]) : null);
      } else if (key === 'alert_sent') {
        values.push(patch[key] ? 1 : 0);
      } else {
        values.push(patch[key]);
      }
    }
  }

  if (sets.length) {
    sets.push("updated_at = datetime('now')");
    db.prepare(`UPDATE leads SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
  }

  return getLeadById(id);
}

export function deleteLead(id) {
  const db = getDb();
  const info = db.prepare('DELETE FROM leads WHERE id = ?').run(id);
  return info.changes > 0;
}

export function addActivity(leadId, { type, channel = '', message_sent = '', note = '' }) {
  const db = getDb();
  db.prepare(
    'INSERT INTO activities (lead_id, type, channel, message_sent, note) VALUES (?, ?, ?, ?, ?)'
  ).run(leadId, type, channel, message_sent, note);
  return getLeadById(leadId);
}

/**
 * Promote any approached leads whose follow-up timestamp has arrived into 'followup_due'.
 */
export function refreshDueFollowups() {
  const db = getDb();
  const info = db
    .prepare(
      `UPDATE leads
       SET status = 'followup_due', updated_at = datetime('now')
       WHERE status = 'approached'
         AND next_followup_at IS NOT NULL
         AND datetime(next_followup_at) <= datetime('now')`
    )
    .run();
  return info.changes;
}

export function addScanLog({ source, fetched_count, new_leads_count, hot_leads_count, status, error_message = '' }) {
  const db = getDb();
  db.prepare(
    `INSERT INTO scan_logs (source, fetched_count, new_leads_count, hot_leads_count, status, error_message)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(source, fetched_count, new_leads_count, hot_leads_count, status, error_message);
}

export function getAutoEmailsSentToday() {
  const db = getDb();
  return db
    .prepare(
      `SELECT COUNT(*) as count FROM activities
       WHERE type = 'approached' AND channel = 'Email' AND note LIKE 'Auto-emailed%' AND date(created_at) = date('now')`
    )
    .get().count;
}

export function hasEmailedAddressBefore(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  const db = getDb();
  const row = db
    .prepare("SELECT id FROM leads WHERE lower(contact_info) = ? AND status != 'new' LIMIT 1")
    .get(clean);
  return Boolean(row);
}

export function getAnalytics() {
  const db = getDb();
  refreshDueFollowups();

  const byStatus = db
    .prepare('SELECT status, COUNT(*) as count FROM leads WHERE is_buyer = 1 GROUP BY status')
    .all();
  const byCountry = db
    .prepare(
      `SELECT country, COUNT(*) as total,
       SUM(CASE WHEN status IN ('replied', 'call_booked', 'won') THEN 1 ELSE 0 END) as engaged,
       SUM(CASE WHEN status = 'won' THEN 1 ELSE 0 END) as won
       FROM leads WHERE is_buyer = 1 GROUP BY country ORDER BY total DESC`
    )
    .all();
  const bySource = db
    .prepare(
      `SELECT source, COUNT(*) as total,
       SUM(CASE WHEN hotness_score >= 7 THEN 1 ELSE 0 END) as hot,
       SUM(CASE WHEN status IN ('replied', 'call_booked', 'won') THEN 1 ELSE 0 END) as engaged
       FROM leads WHERE is_buyer = 1 GROUP BY source ORDER BY total DESC`
    )
    .all();
  const byChannel = db
    .prepare(
      `SELECT approach_channel as channel, COUNT(*) as total,
       SUM(CASE WHEN status IN ('replied', 'call_booked', 'won') THEN 1 ELSE 0 END) as replied
       FROM leads WHERE approach_channel IS NOT NULL AND approach_channel != ''
       GROUP BY approach_channel ORDER BY total DESC`
    )
    .all();

  const approachedToday = db
    .prepare(
      `SELECT COUNT(DISTINCT lead_id) as count FROM activities
       WHERE type IN ('approached', 'followup') AND date(created_at) = date('now')`
    )
    .get().count;

  const dueFollowups = db
    .prepare("SELECT COUNT(*) as count FROM leads WHERE is_buyer = 1 AND status = 'followup_due'")
    .get().count;

  const hotNewCount = db
    .prepare("SELECT COUNT(*) as count FROM leads WHERE is_buyer = 1 AND status = 'new' AND hotness_score >= 7")
    .get().count;

  const recentLogs = db
    .prepare('SELECT * FROM scan_logs ORDER BY id DESC LIMIT 20')
    .all();

  return {
    byStatus,
    byCountry,
    bySource,
    byChannel,
    approachedToday,
    dueFollowups,
    hotNewCount,
    recentLogs,
  };
}
