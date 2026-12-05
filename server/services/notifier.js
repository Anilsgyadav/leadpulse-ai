import nodemailer from 'nodemailer';
import { addActivity, getSettings, updateLead } from '../db.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createTransporter(settings) {
  if (!settings.smtp_host || !settings.smtp_user || !settings.smtp_pass) {
    return null;
  }
  return nodemailer.createTransport({
    host: settings.smtp_host,
    port: Number(settings.smtp_port || 587),
    secure: Number(settings.smtp_port) === 465,
    auth: {
      user: String(settings.smtp_user || '').trim(),
      pass: String(settings.smtp_pass || '').replace(/\s+/g, ''),
    },
  });
}

export async function sendHotLeadAlert(lead, providedSettings = null) {
  const settings = providedSettings || getSettings();
  if (!settings.alerts_enabled) return false;

  let delivered = false;

  // 1. Email Alert
  const transporter = createTransporter(settings);
  if (transporter && settings.alert_to_email) {
    try {
      const subject = `🔥 Hot Lead (${lead.hotness_score}/10 | ${lead.country}): ${lead.title.slice(0, 70)}`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 0 auto; background: #0f172a; color: #e2e8f0; padding: 24px; border-radius: 12px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <span style="background:#f97316; color:#fff; padding:4px 10px; border-radius:999px; font-weight:700; font-size:12px;">🔥 SCORE ${lead.hotness_score}/10</span>
            <span style="color:#94a3b8; font-size:12px;">${escapeHtml(lead.country)} • ${escapeHtml(lead.source_label)}</span>
          </div>
          <h2 style="margin:0 0 10px; color:#ffffff; font-size:18px;">${escapeHtml(lead.title)}</h2>
          <p style="margin:0 0 14px; color:#cbd5e1; font-size:14px;">${escapeHtml(lead.ai_summary || '')}</p>
          <div style="background:#1e293b; padding:12px 14px; border-radius:8px; margin-bottom:16px; font-size:13px;">
            <div><strong>Services:</strong> ${escapeHtml((lead.services_needed || []).join(', '))}</div>
            ${lead.budget_signal ? `<div><strong>Budget:</strong> ${escapeHtml(lead.budget_signal)}</div>` : ''}
            ${lead.contact_info ? `<div><strong>Contact:</strong> ${escapeHtml(lead.contact_info)}</div>` : ''}
            ${lead.urgency_reason ? `<div><strong>Why Hot:</strong> ${escapeHtml(lead.urgency_reason)}</div>` : ''}
          </div>
          ${lead.source_url ? `<a href="${escapeHtml(lead.source_url)}" style="display:inline-block; background:#6366f1; color:#fff; padding:10px 18px; border-radius:8px; text-decoration:none; font-weight:600; margin-bottom:18px;">Open Post & Reply First →</a>` : ''}
          <div style="background:#020617; border:1px solid #334155; padding:14px; border-radius:8px;">
            <div style="font-size:12px; color:#94a3b8; margin-bottom:6px; text-transform:uppercase;">Ready-to-Send AI Pitch</div>
            <pre style="white-space:pre-wrap; font-family:inherit; margin:0; color:#f1f5f9; font-size:13px;">${escapeHtml(lead.ai_pitch_dm || lead.ai_pitch_email || '')}</pre>
          </div>
        </div>
      `;
      await transporter.sendMail({
        from: `"LeadPulse AI" <${settings.smtp_user}>`,
        to: settings.alert_to_email,
        subject,
        html,
      });
      delivered = true;
    } catch (err) {
      console.error('[Notifier] Email send failed:', err.message);
    }
  }

  // 2. Telegram Bot Push (optional)
  if (settings.telegram_bot_token && settings.telegram_chat_id) {
    try {
      const msg = [
        `🔥 *Hot Lead (${lead.hotness_score}/10 | ${lead.country})*`,
        `*${lead.title}*`,
        `Source: ${lead.source_label}`,
        `Services: ${(lead.services_needed || []).join(', ')}`,
        lead.contact_info ? `Contact: ${lead.contact_info}` : '',
        lead.source_url ? `Link: ${lead.source_url}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      await fetch(`https://api.telegram.org/bot${settings.telegram_bot_token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: settings.telegram_chat_id,
          text: msg,
          parse_mode: 'Markdown',
        }),
      });
      delivered = true;
    } catch (err) {
      console.error('[Notifier] Telegram failed:', err.message);
    }
  }

  // 3. Discord Webhook (optional)
  if (settings.discord_webhook_url) {
    try {
      await fetch(settings.discord_webhook_url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: `🔥 **Hot Lead (${lead.hotness_score}/10 | ${lead.country})**: **${lead.title}**\nServices: ${(lead.services_needed || []).join(', ')}\n${lead.source_url || ''}`,
        }),
      });
      delivered = true;
    } catch (err) {
      console.error('[Notifier] Discord failed:', err.message);
    }
  }

  if (delivered && lead.id) {
    updateLead(lead.id, { alert_sent: true });
    addActivity(lead.id, {
      type: 'alert',
      channel: 'Email/Push',
      note: `Instant hot lead alert dispatched (Score ${lead.hotness_score}/10)`,
    });
  }

  return delivered;
}

export async function sendTestEmail(settings) {
  const transporter = createTransporter(settings);
  if (!transporter || !settings.alert_to_email) {
    throw new Error('Please fill SMTP User, SMTP Password (App Password), and Alert Recipient Email first.');
  }
  await transporter.sendMail({
    from: `"LeadPulse AI" <${settings.smtp_user}>`,
    to: settings.alert_to_email,
    subject: '✅ LeadPulse AI — Test Alert Connected!',
    html: `<div style="font-family:sans-serif;padding:20px;background:#0f172a;color:#f8fafc;border-radius:10px;">
      <h2>Your LeadPulse AI Email Alerts are Live! 🚀</h2>
      <p>Whenever a hot international lead (Score ≥ ${settings.min_alert_score}/10) arrives in Australia, Canada, Dubai, UK, or US, you will get an instant alert right here.</p>
    </div>`,
  });
  return true;
}

/**
 * Send a direct outreach email from the panel to a prospect using configured SMTP credentials.
 */
export async function sendOutreachEmail({ to, subject, body, providedSettings = null }) {
  const settings = providedSettings || getSettings();
  const recipient = (to || '').trim();
  if (!recipient || !recipient.includes('@')) {
    throw new Error('Please enter a valid prospect email address.');
  }
  const cleanSubject = (subject || '').trim();
  if (!cleanSubject) {
    throw new Error('Please enter an email subject.');
  }
  const cleanBody = (body || '').trim();
  if (!cleanBody) {
    throw new Error('Please enter the email message body.');
  }

  const transporter = createTransporter(settings);
  if (!transporter) {
    throw new Error('SMTP not configured yet. Go to "Alerts & Settings" and save your Gmail + 16-char App Password first.');
  }

  const senderName = settings.agency_name || 'LeadPulse Outreach';
  const info = await transporter.sendMail({
    from: `"${senderName}" <${settings.smtp_user}>`,
    replyTo: settings.smtp_user,
    to: recipient,
    subject: cleanSubject,
    text: cleanBody,
  });

  return { messageId: info.messageId, from: settings.smtp_user, to: recipient };
}
