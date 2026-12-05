import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import {
  addActivity,
  deleteLead,
  getAnalytics,
  getLeadById,
  getSettings,
  insertLeadIfNew,
  listLeads,
  purgeStaleUncontactedLeads,
  refreshDueFollowups,
  updateLead,
  updateSettings,
} from './db.js';
import { auditWebsite, findAndVerifyEmails } from './services/auditor.js';
import { generateCustomPitch, qualifyAndEnrichLead } from './services/ai.js';
import { sendHotLeadAlert, sendOutreachEmail, sendTestEmail } from './services/notifier.js';
import { getSchedulerStatus, restartScheduler, triggerScanNow } from './services/scheduler.js';

const SECRET_KEYS = [
  'gemini_api_key',
  'groq_api_key',
  'openai_api_key',
  'smtp_pass',
  'telegram_bot_token',
  'google_cse_api_key',
  'serper_api_key',
  'reddit_client_secret',
];

function sanitizeSettingsForClient(settings) {
  const safe = { ...settings };
  for (const k of SECRET_KEYS) {
    safe[`has_${k}`] = Boolean(settings[k]);
    safe[k] = settings[k] ? '••••••••' : '';
  }
  return safe;
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    refreshDueFollowups();
    res.json({ ok: true, scheduler: getSchedulerStatus() });
  });

  app.get('/api/leads', (req, res) => {
    refreshDueFollowups();
    const { country, service, status, minScore, search, dueFollowupOnly, buyersOnly, sortBy } = req.query;
    const leads = listLeads({
      country,
      service,
      status,
      minScore: minScore ? Number(minScore) : undefined,
      search,
      dueFollowupOnly: dueFollowupOnly === 'true',
      buyersOnly: buyersOnly !== 'false',
      sortBy: sortBy || 'latest',
    });
    res.json({ leads, scheduler: getSchedulerStatus() });
  });

  app.post('/api/leads/purge-stale', (req, res) => {
    const settings = getSettings();
    const removed = purgeStaleUncontactedLeads(req.body?.maxAgeDays || settings.max_lead_age_days || 7);
    res.json({ ok: true, removed });
  });

  app.get('/api/leads/:id', (req, res) => {
    const lead = getLeadById(Number(req.params.id));
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    res.json({ lead });
  });

  app.patch('/api/leads/:id', (req, res) => {
    const id = Number(req.params.id);
    const before = getLeadById(id);
    if (!before) return res.status(404).json({ error: 'Lead not found' });

    const updated = updateLead(id, req.body || {});
    if (req.body?.status && req.body.status !== before.status) {
      addActivity(id, {
        type: 'status_change',
        note: `Stage moved from "${before.status}" → "${req.body.status}"`,
      });
    }
    res.json({ lead: getLeadById(id) || updated });
  });

  app.delete('/api/leads/:id', (req, res) => {
    const ok = deleteLead(Number(req.params.id));
    if (!ok) return res.status(404).json({ error: 'Lead not found' });
    res.json({ ok: true });
  });

  /**
   * Log an approach or follow-up with channel, exact message sent, and next follow-up reminder.
   */
  app.post('/api/leads/:id/approach', (req, res) => {
    const id = Number(req.params.id);
    const existing = getLeadById(id);
    if (!existing) return res.status(404).json({ error: 'Lead not found' });

    const { channel = 'Email', message_sent = '', note = '', followup_days = 2, is_followup = false } = req.body || {};
    const now = new Date();
    const nextDays = followup_days === null || followup_days === '' ? null : Number(followup_days);
    const nextFollowupIso =
      nextDays !== null && !Number.isNaN(nextDays) && nextDays > 0
        ? new Date(now.getTime() + nextDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

    const nextStep = is_followup ? Number(existing.followup_step || 0) + 1 : Math.max(1, Number(existing.followup_step || 0));

    updateLead(id, {
      status: 'approached',
      approach_channel: channel,
      last_approached_at: now.toISOString(),
      next_followup_at: nextFollowupIso,
      followup_step: nextStep,
    });

    const lead = addActivity(id, {
      type: is_followup ? 'followup' : 'approached',
      channel,
      message_sent,
      note: note || (nextFollowupIso ? `Next follow-up scheduled in ${nextDays} day(s)` : 'Marked as approached'),
    });

    res.json({ lead });
  });

  /**
   * Send a real outreach email directly from the panel and automatically log the approach + follow-up.
   */
  app.post('/api/leads/:id/send-email', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = getLeadById(id);
      if (!existing) return res.status(404).json({ error: 'Lead not found' });

      const { to, subject, body, note = '', followup_days = 2, is_followup = false } = req.body || {};
      const sendRes = await sendOutreachEmail({ to, subject, body });

      const now = new Date();
      const nextDays = followup_days === null || followup_days === '' ? null : Number(followup_days);
      const nextFollowupIso =
        nextDays !== null && !Number.isNaN(nextDays) && nextDays > 0
          ? new Date(now.getTime() + nextDays * 24 * 60 * 60 * 1000).toISOString()
          : null;

      const nextStep = is_followup ? Number(existing.followup_step || 0) + 1 : Math.max(1, Number(existing.followup_step || 0));

      updateLead(id, {
        status: 'approached',
        approach_channel: 'Email',
        contact_info: existing.contact_info || sendRes.to,
        last_approached_at: now.toISOString(),
        next_followup_at: nextFollowupIso,
        followup_step: nextStep,
      });

      const lead = addActivity(id, {
        type: is_followup ? 'followup' : 'approached',
        channel: 'Email',
        message_sent: `To: ${sendRes.to}\nSubject: ${subject}\n\n${body}`,
        note: note || `Email sent directly from panel to ${sendRes.to}`,
      });

      res.json({ ok: true, sendRes, lead });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/leads/:id/activity', (req, res) => {
    const id = Number(req.params.id);
    const existing = getLeadById(id);
    if (!existing) return res.status(404).json({ error: 'Lead not found' });

    const { type = 'note', channel = '', message_sent = '', note = '', new_status = '' } = req.body || {};
    if (new_status && new_status !== existing.status) {
      updateLead(id, { status: new_status });
    }
    const lead = addActivity(id, { type, channel, message_sent, note });
    res.json({ lead });
  });

  app.post('/api/leads/:id/pitch', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const lead = getLeadById(id);
      if (!lead) return res.status(404).json({ error: 'Lead not found' });

      const { channel = 'Email', angle = 'Full Digital Marketing', isFollowup = false } = req.body || {};
      const settings = getSettings();
      const result = await generateCustomPitch({ lead, channel, angle, isFollowup, settings });

      if (!isFollowup) {
        const field =
          channel === 'WhatsApp' ? 'ai_pitch_whatsapp' : channel.includes('DM') ? 'ai_pitch_dm' : 'ai_pitch_email';
        updateLead(id, { [field]: result.pitch });
      }

      res.json({ pitch: result.pitch, lead: getLeadById(id) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/leads/:id/audit', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const lead = getLeadById(id);
      if (!lead) return res.status(404).json({ error: 'Lead not found' });

      const targetUrl = req.body?.url || lead.website_url;
      if (!targetUrl) return res.status(400).json({ error: 'No website URL provided for this lead' });

      const audit = await auditWebsite(targetUrl);
      updateLead(id, {
        website_url: audit.url,
        contact_info: lead.contact_info || audit.emails[0] || '',
        audit_data: audit,
      });
      const updated = addActivity(id, {
        type: 'audit',
        note: `Audited ${audit.domain}: ${audit.findings.length} finding(s), Meta Pixel ${audit.hasMetaPixel ? 'present' : 'MISSING'}`,
      });
      res.json({ audit, lead: updated });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  /**
   * Scan prospect website (/ + /contact + /about) and verify email MX records.
   */
  app.post('/api/leads/:id/find-email', async (req, res) => {
    try {
      const id = Number(req.params.id);
      const lead = getLeadById(id);
      if (!lead) return res.status(404).json({ error: 'Lead not found' });

      const targetUrl = (req.body?.url || lead.website_url || '').trim();
      if (!targetUrl) {
        return res.status(400).json({
          error: 'No website URL found on this anonymous post. Enter the company website URL to scan for a verified email.',
        });
      }

      const result = await findAndVerifyEmails(targetUrl);
      if (result.bestEmail) {
        updateLead(id, {
          website_url: result.url,
          contact_info: result.bestEmail,
        });
        addActivity(id, {
          type: 'audit',
          note: `Found & MX-verified email: ${result.bestEmail} (Mail server: ${result.mxHost})`,
        });
      } else {
        updateLead(id, { website_url: result.url });
      }

      res.json({ result, lead: getLeadById(id) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  /**
   * Quick Capture: paste any LinkedIn/FB/X/Upwork post & auto-qualify + store in CRM.
   */
  app.post('/api/capture', async (req, res) => {
    try {
      const { text = '', title = '', source_url = '', source_label = 'Quick Capture', country_override = '', company_or_author = '' } = req.body || {};
      if (!text.trim() && !title.trim()) {
        return res.status(400).json({ error: 'Please paste the post text or requirement details' });
      }

      const settings = getSettings();
      const derivedTitle = title.trim() || text.trim().split('\n')[0].slice(0, 110);
      const rawLead = {
        external_id: `manual:${crypto.createHash('sha1').update(`${derivedTitle}:${text.slice(0, 200)}:${Date.now()}`).digest('hex')}`,
        source: 'manual',
        source_label,
        source_url,
        title: derivedTitle,
        raw_text: text.trim(),
        company_or_author,
      };

      const aiData = await qualifyAndEnrichLead(rawLead, settings);
      if (country_override && country_override !== 'AUTO') {
        aiData.country = country_override;
      }
      // Manual captures are explicitly chosen by user, so always mark as buyer
      aiData.is_buyer = true;
      aiData.hotness_score = Math.max(7, aiData.hotness_score);

      const { lead } = insertLeadIfNew({ ...rawLead, ...aiData });
      res.json({ lead });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * Standalone Prospect Website & Meta Pixel Audit (+ optional save to CRM).
   */
  app.post('/api/audit-prospect', async (req, res) => {
    try {
      const { url, country = 'GLOBAL', company_name = '', saveAsLead = false } = req.body || {};
      const audit = await auditWebsite(url);
      const settings = getSettings();

      const draftInput = {
        source: 'audit',
        source_label: 'Website & Pixel Audit',
        source_url: audit.url,
        title: `${company_name || audit.domain} — Website & Meta Ads Opportunity`,
        raw_text: `Audited ${audit.url} (${audit.techStack.join(', ')}). Findings: ${audit.findings.join(' ')}`,
        company_or_author: company_name || audit.domain,
        audit_data: audit,
      };

      const aiData = await qualifyAndEnrichLead(draftInput, settings);
      if (country && country !== 'GLOBAL') aiData.country = country;
      aiData.is_buyer = true;
      aiData.contact_info = audit.emails[0] || aiData.contact_info || '';
      aiData.website_url = audit.url;

      let savedLead = null;
      if (saveAsLead) {
        const { lead } = insertLeadIfNew({
          ...draftInput,
          ...aiData,
          external_id: `audit:${audit.domain}:${Date.now()}`,
        });
        savedLead = lead;
      }

      res.json({ audit, aiData, lead: savedLead });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  /**
   * Bulk Brand Website Importer: audit up to 15 URLs, extract MX-verified emails, and save to CRM.
   */
  app.post('/api/bulk-audit', async (req, res) => {
    try {
      const { urlsText = '', country = 'GLOBAL' } = req.body || {};
      const urls = [...new Set(urlsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean))].slice(0, 15);
      if (!urls.length) {
        return res.status(400).json({ error: 'Please paste at least one website URL.' });
      }

      const settings = getSettings();
      const results = [];

      for (const rawUrl of urls) {
        try {
          const [audit, emailRes] = await Promise.all([
            auditWebsite(rawUrl),
            findAndVerifyEmails(rawUrl).catch(() => null),
          ]);
          const verifiedEmail = emailRes?.bestEmail || audit.emails?.[0] || '';
          const draftInput = {
            source: 'audit',
            source_label: 'Bulk Website Audit',
            source_url: audit.url,
            website_url: audit.url,
            title: `${audit.domain} — Website & Meta Ads Opportunity`,
            raw_text: `Audited ${audit.url} (${audit.techStack.join(', ')}). Findings: ${audit.findings.join(' ')}`,
            company_or_author: audit.domain,
            audit_data: audit,
          };
          const aiData = await qualifyAndEnrichLead(draftInput, settings);
          if (country && country !== 'GLOBAL') aiData.country = country;
          aiData.is_buyer = true;
          aiData.contact_info = verifiedEmail;
          aiData.website_url = audit.url;

          const { lead } = insertLeadIfNew({
            ...draftInput,
            ...aiData,
            external_id: `bulk-audit:${audit.domain}:${Date.now()}`,
          });
          results.push({ url: rawUrl, domain: audit.domain, email: verifiedEmail, ok: true, leadId: lead.id });
        } catch (err) {
          results.push({ url: rawUrl, ok: false, error: err.message });
        }
      }

      res.json({ results, savedCount: results.filter((r) => r.ok).length });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/api/scan', async (req, res) => {
    try {
      const result = await triggerScanNow();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/analytics', (req, res) => {
    res.json({
      analytics: getAnalytics(),
      scheduler: getSchedulerStatus(),
    });
  });

  app.get('/api/settings', (req, res) => {
    res.json({ settings: sanitizeSettingsForClient(getSettings()) });
  });

  app.put('/api/settings', (req, res) => {
    const incoming = { ...(req.body || {}) };
    for (const k of SECRET_KEYS) {
      if (incoming[k] === '••••••••') {
        delete incoming[k];
      }
    }
    const updated = updateSettings(incoming);
    restartScheduler();
    res.json({ settings: sanitizeSettingsForClient(updated), scheduler: getSchedulerStatus() });
  });

  app.post('/api/settings/test-email', async (req, res) => {
    try {
      const current = getSettings();
      const incoming = { ...(req.body || {}) };
      for (const k of SECRET_KEYS) {
        if (incoming[k] === '••••••••' || !incoming[k]) {
          incoming[k] = current[k];
        }
      }
      await sendTestEmail({ ...current, ...incoming });
      res.json({ ok: true, message: 'Test email sent successfully!' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Serve built React frontend in production if client/dist exists
  const distPath = path.resolve(process.cwd(), 'client', 'dist');
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}
