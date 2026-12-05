import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../app.js';
import { getDb, initDb, insertLeadIfNew, listLeads, purgeStaleUncontactedLeads, refreshDueFollowups, updateLead } from '../db.js';
import { isFreshPost, parseRssOrAtomItems } from '../collectors/index.js';
import { qualifyAndEnrichLead, extractContactAndWebsite } from '../services/ai.js';
import { extractCleanEmails, findAndVerifyEmails, normalizeWebsiteUrl } from '../services/auditor.js';
import { stopScheduler } from '../services/scheduler.js';

test('AI scorer detects buyer intent, target country, and rejects [For Hire] sellers', async () => {
  const buyer = await qualifyAndEnrichLead(
    {
      title: '[Hiring] Need Shopify & Meta Ads expert in Dubai for skincare launch',
      raw_text: 'Urgent requirement this week. Budget AED 5000. Email us at founder@glowuae.com',
      company_or_author: 'GlowUAE',
    },
    { ai_provider: 'builtin', agency_services: 'Web Dev & Meta Ads' }
  );

  assert.equal(buyer.is_buyer, true);
  assert.equal(buyer.country, 'UAE');
  assert.ok(buyer.services_needed.includes('Shopify'));
  assert.ok(buyer.services_needed.includes('Meta Ads'));
  assert.ok(buyer.hotness_score >= 8);
  assert.equal(buyer.contact_info, 'founder@glowuae.com');

  const seller = await qualifyAndEnrichLead(
    {
      title: '[For Hire] Full Stack Web Developer available for work',
      raw_text: 'I am a freelance web developer offering my services for React and WordPress.',
      company_or_author: 'dev_promo',
    },
    { ai_provider: 'builtin', agency_services: 'Web Dev & Meta Ads' }
  );

  assert.equal(seller.is_buyer, false);

  const jobSeeker = await qualifyAndEnrichLead(
    {
      title: 'Ask HN: Who wants to be hired? (December 2026)',
      raw_text: 'Full-stack engineer seeking employment in React.',
      company_or_author: 'seeker1',
    },
    { ai_provider: 'builtin', agency_services: 'Web Dev & Meta Ads' }
  );
  assert.equal(jobSeeker.is_buyer, false);

  const fullTimeEmployee = await qualifyAndEnrichLead(
    {
      title: 'Marketing Manager — TechCorp',
      raw_text: 'This is a full-time employee role with 401k, health insurance, and paid time off.',
      company_or_author: 'TechCorp',
      is_job_board: true,
    },
    { ai_provider: 'builtin', agency_services: 'Web Dev & Meta Ads' }
  );
  assert.equal(fullTimeEmployee.is_buyer, false);

  const { phone } = extractContactAndWebsite('Call me on WhatsApp at +971 50 123 4567 for Dubai Shopify');
  assert.equal(phone, '+971 50 123 4567');

  assert.match(buyer.ai_pitch_email, /Shopify/i);
  assert.match(buyer.ai_pitch_email, /Best Regards,\s*Shruti Ghule\s*\+918356077430/);
  assert.match(buyer.ai_pitch_whatsapp, /Best Regards,\s*Shruti Ghule\s*\+918356077430/);

  const seoLead = await qualifyAndEnrichLead(
    {
      title: 'Tennessee Law Firm Website and SEO',
      raw_text: 'Need a modern WordPress website and local SEO for our law firm in US.',
      company_or_author: 'Client (USD)',
    },
    { ai_provider: 'builtin', agency_services: 'Web Dev & SEO' }
  );
  assert.match(seoLead.ai_pitch_email, /^Hi,/m);
  assert.match(seoLead.ai_pitch_email, /technical\/local SEO/i);
  assert.match(seoLead.ai_pitch_email, /Best Regards,\s*Shruti Ghule\s*\+918356077430/);
});

test('Freshness filter, latest-first sort, and stale purge work accurately', () => {
  initDb(':memory:');
  try {
    const nowIso = new Date().toISOString();
    const oldIso = new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString();

    assert.equal(isFreshPost(nowIso, 7), true);
    assert.equal(isFreshPost(oldIso, 7), false);

    insertLeadIfNew({
      external_id: 'old-hn',
      source: 'hackernews',
      source_label: 'Hacker News',
      title: 'Old 2022 thread',
      hotness_score: 10,
      is_buyer: true,
      posted_at: oldIso,
    });
    insertLeadIfNew({
      external_id: 'fresh-reddit',
      source: 'reddit',
      source_label: 'r/forhire',
      title: 'Fresh Shopify project today',
      hotness_score: 7,
      is_buyer: true,
      posted_at: nowIso,
    });

    const sorted = listLeads({ sortBy: 'latest' });
    assert.equal(sorted[0].external_id, 'fresh-reddit');

    const removed = purgeStaleUncontactedLeads(7);
    assert.equal(removed, 1);
    assert.equal(listLeads().length, 1);
  } finally {
    getDb().close();
  }
});

test('RSS parser extracts items cleanly and strips HTML', () => {
  const xml = `
    <rss><channel>
      <item>
        <title>Need a website redesign in Melbourne</title>
        <link>https://example.com/post/1</link>
        <description><![CDATA[<p>Looking for a <b>WordPress</b> developer ASAP.</p>]]></description>
        <guid>post-1</guid>
      </item>
    </channel></rss>`;
  const items = parseRssOrAtomItems(xml);
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Need a website redesign in Melbourne');
  assert.equal(items[0].body, 'Looking for a WordPress developer ASAP.');
  assert.equal(items[0].url, 'https://example.com/post/1');
});

test('Auditor SSRF guard and email extraction work cleanly', async () => {
  assert.throws(() => normalizeWebsiteUrl('http://localhost:3001'), /Local\/internal/);
  assert.throws(() => normalizeWebsiteUrl('http://mybox.local'), /Local\/internal/);
  assert.equal(normalizeWebsiteUrl('example.com').toString(), 'https://example.com/');

  const emails = extractCleanEmails(
    'Contact <a href="mailto:founder@brand.com.au">Email</a> or logo@2x.png or noreply@brand.com.au'
  );
  assert.deepEqual(emails, ['founder@brand.com.au']);
  await assert.rejects(() => findAndVerifyEmails('http://localhost:3001'), /Local\/internal/);
});

test('Full API workflow: capture -> approach -> timeline -> follow-up due promotion -> settings masking', async () => {
  initDb(':memory:');
  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    // 2. Capture lead
    const captured = await fetch(`${baseUrl}/api/capture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source_label: 'LinkedIn Post',
        company_or_author: 'Sarah (Toronto)',
        text: 'Looking for a web developer and social media agency in Canada for our dental clinic. Budget CAD 4,000.',
      }),
    }).then((r) => r.json());

    assert.ok(captured.lead.id);
    assert.equal(captured.lead.country, 'CA');
    assert.equal(captured.lead.status, 'new');

    const leadId = captured.lead.id;

    // 3. Log approach
    const approached = await fetch(`${baseUrl}/api/leads/${leadId}/approach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'LinkedIn DM',
        message_sent: 'Hey Sarah, saw your post about the dental clinic redesign!',
        note: 'Sent personalized DM with 2-min audit offer',
        followup_days: 2,
      }),
    }).then((r) => r.json());

    assert.equal(approached.lead.status, 'approached');
    assert.equal(approached.lead.approach_channel, 'LinkedIn DM');
    assert.equal(approached.lead.activities.length, 1);
    assert.equal(approached.lead.activities[0].channel, 'LinkedIn DM');
    assert.match(approached.lead.activities[0].message_sent, /dental clinic/);

    // 4. Simulate overdue follow-up & verify automatic promotion
    updateLead(leadId, { next_followup_at: '2020-01-01T00:00:00.000Z' });
    const promoted = refreshDueFollowups();
    assert.equal(promoted, 1);

    const fetched = await fetch(`${baseUrl}/api/leads/${leadId}`).then((r) => r.json());
    assert.equal(fetched.lead.status, 'followup_due');

    // 5. Direct Email validation when SMTP is not yet configured
    const emailRes = await fetch(`${baseUrl}/api/leads/${leadId}/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: 'sarah@example.com',
        subject: 'Quick question',
        body: 'Hi Sarah, happy to help.',
      }),
    });
    assert.equal(emailRes.status, 400);
    const emailErr = await emailRes.json();
    assert.match(emailErr.error, /SMTP not configured/i);

    // 6. Settings secret masking
    const savedSettings = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gemini_api_key: 'secret-test-key', ai_provider: 'gemini' }),
    }).then((r) => r.json());

    assert.equal(savedSettings.settings.gemini_api_key, '••••••••');
    assert.equal(savedSettings.settings.has_gemini_api_key, true);
    assert.equal(savedSettings.settings.ai_provider, 'gemini');
  } finally {
    stopScheduler();
    server.closeAllConnections?.();
    server.close();
    getDb().close();
  }
});
