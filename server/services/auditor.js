import dns from 'node:dns/promises';
import net from 'node:net';

function isPrivateIp(ip) {
  if (!net.isIP(ip)) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === '0.0.0.0') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  const parts = ip.split('.').map(Number);
  if (parts.length === 4 && parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  return false;
}

export function normalizeWebsiteUrl(raw) {
  let trimmed = (raw || '').trim();
  if (!trimmed) throw new Error('Website URL is required');
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  const url = new URL(trimmed);
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Only http/https URLs are allowed');
  }
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Local/internal hostnames cannot be audited');
  }
  return url;
}

/**
 * Audit a prospect website for Web Dev, SEO, Speed, Tech Stack, and Meta/Google tracking signals.
 */
export async function auditWebsite(rawUrl) {
  const url = normalizeWebsiteUrl(rawUrl);

  const resolved = await dns.lookup(url.hostname, { all: true }).catch(() => []);
  if (!resolved.length || resolved.some((r) => isPrivateIp(r.address))) {
    throw new Error('Target domain could not be resolved to a public IP');
  }

  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  let response;
  let html = '';
  try {
    response = await fetch(url.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LeadPulseAuditor/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    html = await response.text();
  } finally {
    clearTimeout(timer);
  }

  const responseTimeMs = Date.now() - start;
  const finalUrl = response.url || url.toString();
  const isHttps = finalUrl.startsWith('https://');
  const lower = html.toLowerCase();

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 140) : '';

  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const metaDescription = descMatch ? descMatch[1].trim().slice(0, 220) : '';

  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const hasH1 = /<h1[\s>]/i.test(html);
  const hasMetaPixel =
    lower.includes('connect.facebook.net') ||
    lower.includes('fbq(') ||
    lower.includes('facebook-domain-verification');
  const hasGoogleTag =
    lower.includes('googletagmanager.com') ||
    lower.includes('gtag(') ||
    lower.includes('google-analytics.com');
  const hasTikTokPixel = lower.includes('analytics.tiktok.com') || lower.includes('ttq.');

  const techStack = [];
  if (lower.includes('cdn.shopify.com') || lower.includes('shopify.theme')) techStack.push('Shopify');
  if (lower.includes('wp-content') || lower.includes('wp-includes')) techStack.push('WordPress');
  if (lower.includes('woocommerce')) techStack.push('WooCommerce');
  if (lower.includes('webflow.com') || lower.includes('data-wf-site')) techStack.push('Webflow');
  if (lower.includes('wixstatic.com')) techStack.push('Wix');
  if (lower.includes('squarespace.com')) techStack.push('Squarespace');
  if (lower.includes('_next/static')) techStack.push('Next.js');
  if (!techStack.length) techStack.push('Custom / Other');

  const emails = extractCleanEmails(html).slice(0, 5);
  const phones = extractCleanPhones(html).slice(0, 3);

  const socialMatches = [
    ...html.matchAll(/https?:\/\/(?:www\.)?(instagram\.com|facebook\.com|linkedin\.com|tiktok\.com|x\.com|twitter\.com)\/[a-zA-Z0-9_./-]+/gi),
  ].map((m) => m[0].replace(/["')>]+$/, ''));
  const socials = [...new Set(socialMatches)].slice(0, 6);

  const findings = [];
  const recommendedServices = new Set();

  if (!isHttps) {
    findings.push('Website is not serving over HTTPS (trust & conversion killer).');
    recommendedServices.add('Web Dev');
  }
  if (responseTimeMs > 1500) {
    findings.push(`Slow initial HTML response (${responseTimeMs} ms) — hurts Google & Meta Ad conversion rates.`);
    recommendedServices.add('Web Dev');
  }
  if (!hasViewport) {
    findings.push('Missing mobile viewport meta tag — mobile users experience broken layout.');
    recommendedServices.add('Web Dev');
  }
  if (!metaDescription || !hasH1) {
    findings.push('Missing core on-page SEO tags (Meta Description or H1 heading).');
    recommendedServices.add('SEO');
  }
  if (!hasMetaPixel) {
    findings.push('No Meta (Facebook/Instagram) Pixel detected — missing retargeting & conversion tracking.');
    recommendedServices.add('Meta Ads');
  }
  if (!hasGoogleTag) {
    findings.push('No Google Analytics / GTM tag detected — flying blind on traffic & funnel ROI.');
    recommendedServices.add('Full Digital Marketing');
  }
  if (techStack.includes('Wix') || techStack.includes('Squarespace')) {
    findings.push(`Built on ${techStack[0]} — upgrading to a high-converting custom/Shopify funnel can boost ROAS.`);
    recommendedServices.add('Web Dev');
  }

  if (!findings.length) {
    findings.push('Technical basics look solid — opportunity lies in CRO, Meta Ads creative testing & social growth.');
    recommendedServices.add('Meta Ads');
    recommendedServices.add('Social Media');
  }

  const opportunityScore = Math.min(10, 5 + findings.length);

  return {
    url: finalUrl,
    domain: url.hostname,
    statusCode: response.status,
    isHttps,
    responseTimeMs,
    title,
    metaDescription,
    hasViewport,
    hasH1,
    hasMetaPixel,
    hasGoogleTag,
    hasTikTokPixel,
    techStack,
    emails,
    phones,
    socials,
    findings,
    recommendedServices: [...recommendedServices],
    opportunityScore,
    auditedAt: new Date().toISOString(),
  };
}

export function extractCleanEmails(html = '') {
  const mailtoMatches = [...html.matchAll(/mailto:([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/gi)].map((m) =>
    m[1].toLowerCase()
  );
  const textMatches = [...html.matchAll(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)].map((m) =>
    m[0].toLowerCase()
  );
  const junk = /\.(png|jpg|jpeg|svg|webp|gif|css|js)$|sentry|wixpress|example\.com|domain\.com|email\.com|noreply|no-reply/i;
  return [...new Set([...mailtoMatches, ...textMatches])].filter((e) => !junk.test(e)).slice(0, 8);
}

export function extractCleanPhones(html = '') {
  const telMatches = [...html.matchAll(/tel:(\+?[0-9][0-9\s().-]{7,18})/gi)].map((m) => m[1].trim());
  const waMatches = [...html.matchAll(/wa\.me\/(\d{8,15})/gi)].map((m) => `+${m[1]}`);
  const intlMatches = [...html.matchAll(/(?:^|[\s>])(\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4})(?:[\s<.,]|$)/g)].map(
    (m) => m[1].trim()
  );
  return [...new Set([...waMatches, ...telMatches, ...intlMatches])]
    .filter((p) => p.replace(/\D/g, '').length >= 8 && p.replace(/\D/g, '').length <= 15)
    .slice(0, 5);
}

async function fetchHtmlSafe(targetUrl, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LeadPulseAuditor/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) return '';
    return await res.text();
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyEmailDomainMx(email) {
  const domain = String(email || '').split('@')[1];
  if (!domain) return { mxValid: false, mxHost: '' };
  try {
    const records = await dns.resolveMx(domain);
    if (records && records.length > 0) {
      records.sort((a, b) => a.priority - b.priority);
      return { mxValid: true, mxHost: records[0].exchange };
    }
  } catch {
    // No MX records
  }
  return { mxValid: false, mxHost: '' };
}

/**
 * Crawl homepage + /contact + /contact-us + /about and verify email domain MX records.
 */
export async function findAndVerifyEmails(rawUrl) {
  const url = normalizeWebsiteUrl(rawUrl);
  const resolved = await dns.lookup(url.hostname, { all: true }).catch(() => []);
  if (!resolved.length || resolved.some((r) => isPrivateIp(r.address))) {
    throw new Error('Target domain could not be resolved to a public IP');
  }

  const origin = `${url.protocol}//${url.host}`;
  const pagesToCheck = [url.toString(), `${origin}/contact`, `${origin}/contact-us`, `${origin}/about`];
  const foundSet = new Set();
  const phoneSet = new Set();

  for (const pageUrl of pagesToCheck) {
    const html = await fetchHtmlSafe(pageUrl, 6500);
    if (!html) continue;
    for (const em of extractCleanEmails(html)) {
      foundSet.add(em);
    }
    for (const ph of extractCleanPhones(html)) {
      phoneSet.add(ph);
    }
    if (foundSet.size >= 2 && pageUrl !== url.toString()) break;
  }

  const verified = [];
  for (const email of [...foundSet].slice(0, 6)) {
    const mx = await verifyEmailDomainMx(email);
    verified.push({ email, ...mx });
  }

  const mxValidList = verified.filter((v) => v.mxValid);
  const best = mxValidList[0] || null;
  const phones = [...phoneSet].slice(0, 3);

  return {
    url: url.toString(),
    domain: url.hostname,
    emails: verified,
    phones,
    bestEmail: best ? best.email : '',
    bestPhone: phones[0] || '',
    mxHost: best ? best.mxHost : '',
  };
}
