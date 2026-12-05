import React, { useEffect, useState } from 'react';
import { Bot, Mail, Radar, Save, Send } from 'lucide-react';
import { api } from '../api.js';

export default function SettingsView({ onSaved }) {
  const [form, setForm] = useState(null);
  const [subredditsText, setSubredditsText] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [rssText, setRssText] = useState('');
  const [saving, setSaving] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    api.getSettings().then(({ settings }) => {
      setForm(settings);
      setSubredditsText((settings.reddit_subreddits || []).join(', '));
      setKeywordsText((settings.keywords || []).join(', '));
      setRssText((settings.custom_rss_urls || []).join('\n'));
    });
  }, []);

  if (!form) return <div className="text-sm text-slate-500">Loading settings...</div>;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      const payload = {
        ...form,
        smtp_port: Number(form.smtp_port || 587),
        min_alert_score: Number(form.min_alert_score || 7),
        min_auto_outreach_score: Number(form.min_auto_outreach_score || 7),
        max_auto_emails_per_day: Number(form.max_auto_emails_per_day || 20),
        scan_interval_minutes: Number(form.scan_interval_minutes || 5),
        max_lead_age_days: Number(form.max_lead_age_days || 7),
        daily_approach_goal: Number(form.daily_approach_goal || 10),
        reddit_subreddits: subredditsText
          .split(',')
          .map((s) => s.trim().replace(/^r\//i, ''))
          .filter(Boolean),
        keywords: keywordsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        custom_rss_urls: rssText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await api.saveSettings(payload);
      setForm(res.settings);
      setBanner({ type: 'ok', text: 'Settings saved & scheduler updated!' });
      onSaved?.();
    } catch (err) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestEmail() {
    setTestingEmail(true);
    setBanner(null);
    try {
      const res = await api.sendTestEmail(form);
      setBanner({ type: 'ok', text: res.message || 'Test email sent!' });
    } catch (err) {
      setBanner({ type: 'err', text: err.message });
    } finally {
      setTestingEmail(false);
    }
  }

  const inputCls =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none';

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {banner && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {banner.text}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* AI Brain Config */}
        <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Bot className="h-4 w-4 text-indigo-600" />
            AI Qualification &amp; Pitch Brain
          </div>
          <p className="text-xs text-slate-500">
            Built-in Smart Engine bina API key ke bhi kaam karta hai. Best results ke liye Gemini API ya OpenAI API key daalein.
          </p>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">AI Provider</label>
            <select
              value={form.ai_provider}
              onChange={(e) => setForm({ ...form, ai_provider: e.target.value })}
              className={inputCls}
            >
              <option value="builtin">Built-in Smart Scorer (Free / Offline)</option>
              <option value="groq">Groq API (Ultra-Fast Free Tier)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI API</option>
            </select>
          </div>

          {form.ai_provider === 'groq' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Groq API Key</label>
                <input
                  type="password"
                  value={form.groq_api_key || ''}
                  onChange={(e) => setForm({ ...form, groq_api_key: e.target.value })}
                  placeholder="gsk_..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Groq Model</label>
                <input
                  type="text"
                  value={form.groq_model || 'llama-3.3-70b-versatile'}
                  onChange={(e) => setForm({ ...form, groq_model: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {form.ai_provider === 'gemini' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Gemini API Key</label>
                <input
                  type="password"
                  value={form.gemini_api_key}
                  onChange={(e) => setForm({ ...form, gemini_api_key: e.target.value })}
                  placeholder="AIza..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Gemini Model</label>
                <input
                  type="text"
                  value={form.gemini_model}
                  onChange={(e) => setForm({ ...form, gemini_model: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          {form.ai_provider === 'openai' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">OpenAI API Key</label>
                <input
                  type="password"
                  value={form.openai_api_key}
                  onChange={(e) => setForm({ ...form, openai_api_key: e.target.value })}
                  placeholder="sk-..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Model</label>
                <input
                  type="text"
                  value={form.openai_model}
                  onChange={(e) => setForm({ ...form, openai_model: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Your Agency Services (used in AI pitches)</label>
            <input
              type="text"
              value={form.agency_services}
              onChange={(e) => setForm({ ...form, agency_services: e.target.value })}
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Email &amp; WhatsApp Signature</label>
            <textarea
              rows={3}
              value={form.email_signature || ''}
              onChange={(e) => setForm({ ...form, email_signature: e.target.value })}
              placeholder={"Best Regards,\nShruti Ghule\n+918356077430"}
              className={inputCls}
            />
          </div>
        </div>

        {/* Instant Email & Push Alerts */}
        <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Mail className="h-4 w-4 text-orange-600" />
              Instant Email &amp; Push Alerts
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.alerts_enabled)}
                onChange={(e) => setForm({ ...form, alerts_enabled: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              Enable Alerts
            </label>
          </div>

          <p className="text-xs text-slate-500">
            Gmail use karne ke liye Google Account &rarr; Security &rarr; 2-Step Verification &rarr; <strong>App Password</strong> banakar SMTP App Password mein daalein.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">SMTP Host</label>
              <input
                type="text"
                value={form.smtp_host}
                onChange={(e) => setForm({ ...form, smtp_host: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Port</label>
              <input
                type="number"
                value={form.smtp_port}
                onChange={(e) => setForm({ ...form, smtp_port: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">SMTP Email (Sender)</label>
              <input
                type="email"
                value={form.smtp_user}
                onChange={(e) => setForm({ ...form, smtp_user: e.target.value })}
                placeholder="you@gmail.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">SMTP App Password</label>
              <input
                type="password"
                value={form.smtp_pass}
                onChange={(e) => setForm({ ...form, smtp_pass: e.target.value })}
                placeholder="16-char App Password"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">Send Hot Lead Alerts To</label>
              <input
                type="email"
                value={form.alert_to_email}
                onChange={(e) => setForm({ ...form, alert_to_email: e.target.value })}
                placeholder="your-inbox@gmail.com"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Min Alert Score</label>
              <input
                type="number"
                min={1}
                max={10}
                value={form.min_alert_score}
                onChange={(e) => setForm({ ...form, min_alert_score: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Telegram Bot Token (optional)</label>
              <input
                type="password"
                value={form.telegram_bot_token}
                onChange={(e) => setForm({ ...form, telegram_bot_token: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Telegram Chat ID (optional)</label>
              <input
                type="text"
                value={form.telegram_chat_id}
                onChange={(e) => setForm({ ...form, telegram_chat_id: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-indigo-950">Auto-Email New Leads (Autopilot)</div>
                <div className="text-[11px] text-indigo-800/80">
                  Jaise hi nayi valid-email lead aaye, turant aapke Gmail se tailored pitch mail bhej dega + 2-day follow-up lagayega.
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-indigo-900">
                <input
                  type="checkbox"
                  checked={Boolean(form.auto_outreach_enabled)}
                  onChange={(e) => setForm({ ...form, auto_outreach_enabled: e.target.checked })}
                  className="h-4 w-4 accent-indigo-600"
                />
                Enable Auto-Email
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-indigo-900">Min Score for Auto-Email</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.min_auto_outreach_score ?? 7}
                  onChange={(e) => setForm({ ...form, min_auto_outreach_score: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-indigo-900">Max Auto-Emails / Day (Gmail Safe Cap)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={form.max_auto_emails_per_day ?? 20}
                  onChange={(e) => setForm({ ...form, max_auto_emails_per_day: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleTestEmail}
              disabled={testingEmail}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-semibold text-orange-700 hover:bg-orange-100 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {testingEmail ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>
        </div>
      </div>

      {/* Scanner & Sources */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Radar className="h-4 w-4 text-emerald-600" />
            Live Lead Scanner Sources &amp; Freshness
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.enable_freelancer_bidding)}
                onChange={(e) => setForm({ ...form, enable_freelancer_bidding: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              Include Freelancer.com Bidding Leads
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.auto_scan_enabled)}
                onChange={(e) => setForm({ ...form, auto_scan_enabled: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              Auto-Scan Background Radar
            </label>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Scan Interval (min)</label>
            <input
              type="number"
              min={2}
              max={120}
              value={form.scan_interval_minutes}
              onChange={(e) => setForm({ ...form, scan_interval_minutes: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Only Leads Within (Days)</label>
            <input
              type="number"
              min={1}
              max={30}
              value={form.max_lead_age_days ?? 7}
              onChange={(e) => setForm({ ...form, max_lead_age_days: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Daily Approach Goal</label>
            <input
              type="number"
              min={1}
              max={100}
              value={form.daily_approach_goal}
              onChange={(e) => setForm({ ...form, daily_approach_goal: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Discord Webhook (optional)</label>
            <input
              type="url"
              value={form.discord_webhook_url}
              onChange={(e) => setForm({ ...form, discord_webhook_url: e.target.value })}
              placeholder="https://discord.com/api/webhooks/..."
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Reddit Subreddits (comma-separated)
            </label>
            <textarea
              rows={3}
              value={subredditsText}
              onChange={(e) => setSubredditsText(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Requirement Keywords (comma-separated)
            </label>
            <textarea
              rows={3}
              value={keywordsText}
              onChange={(e) => setKeywordsText(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Custom RSS Feeds (one URL per line &mdash; e.g. Google Alerts RSS)
            </label>
            <textarea
              rows={2}
              value={rssText}
              onChange={(e) => setRssText(e.target.value)}
              placeholder="https://www.google.com/alerts/feeds/..."
              className={inputCls}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-600">
                Serper.dev API Key (Recommended for LinkedIn / X / Facebook — 2,500 Free at serper.dev)
              </label>
              <input
                type="password"
                value={form.serper_api_key || ''}
                onChange={(e) => setForm({ ...form, serper_api_key: e.target.value })}
                placeholder="Paste Serper.dev API key..."
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Google CSE API Key (optional)</label>
              <input
                type="password"
                value={form.google_cse_api_key}
                onChange={(e) => setForm({ ...form, google_cse_api_key: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Google CSE Search Engine ID (cx)</label>
              <input
                type="text"
                value={form.google_cse_cx}
                onChange={(e) => setForm({ ...form, google_cse_cx: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Reddit OAuth Client ID</label>
              <input
                type="text"
                value={form.reddit_client_id || ''}
                onChange={(e) => setForm({ ...form, reddit_client_id: e.target.value })}
                placeholder="reddit.com/prefs/apps"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Reddit OAuth Secret</label>
              <input
                type="password"
                value={form.reddit_client_secret || ''}
                onChange={(e) => setForm({ ...form, reddit_client_secret: e.target.value })}
                placeholder="Client Secret"
                className={inputCls}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </form>
  );
}
