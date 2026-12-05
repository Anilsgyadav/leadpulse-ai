import {
  addActivity,
  addScanLog,
  getAutoEmailsSentToday,
  getSettings,
  hasEmailedAddressBefore,
  insertLeadIfNew,
  updateLead,
} from '../db.js';
import { ALLOWED_TARGET_COUNTRIES, qualifyAndEnrichLead } from '../services/ai.js';
import { auditWebsite, findAndVerifyEmails } from '../services/auditor.js';
import { sendHotLeadAlert, sendOutreachEmail } from '../services/notifier.js';

const FETCH_TIMEOUT_MS = 10000;

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function stripHtml(html = '') {
  return html
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseRssOrAtomItems(xml) {
  const items = [];
  const itemMatches = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi)];
  for (const m of itemMatches) {
    const block = m[2];
    const getTag = (tag) => {
      const t = block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
      return t ? stripHtml(t[1]) : '';
    };
    const linkTag =
      block.match(/<link[^>]+href=["']([^"']+)["']/i)?.[1] || getTag('link');
    const title = getTag('title');
    const body = getTag('description') || getTag('content') || getTag('summary');
    const author = getTag('author') || getTag('name') || getTag('dc:creator');
    const id = getTag('guid') || getTag('id') || linkTag || title;
    const pubDate = getTag('pubDate') || getTag('published') || getTag('updated');

    if (title) {
      items.push({ id, title, body, url: linkTag, author, pubDate });
    }
  }
  return items;
}

function matchesKeywords(text, keywords) {
  const lower = text.toLowerCase();
  if (/\[hiring\]/i.test(lower)) return true;
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

export function isFreshPost(postedAt, maxAgeDays = 7) {
  if (!postedAt) return true;
  const ts = new Date(postedAt).getTime();
  if (Number.isNaN(ts)) return true;
  const maxAgeMs = Math.max(1, Number(maxAgeDays || 7)) * 24 * 60 * 60 * 1000;
  return Date.now() - ts <= maxAgeMs;
}

const UNRELATED_ROLE_REGEX = /\b(financial controller|accountant|data engineer|machine learning|rust developer|devops|kubernetes|qa engineer|cybersecurity)\b/i;

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const FREELANCE_CONTRACT_REGEX = /\b(freelance|freelancer|contract|contractor|consultant|agency|retainer|part[\s-]*time|project[\s-]*based)\b/i;

function parseRedditRssItems(xml, keywords) {
  return parseRssOrAtomItems(xml)
    .filter((item) => {
      const combined = `${item.title} ${item.body}`;
      if (/\[for\s*hire\]/i.test(item.title)) return false;
      if (/\[hiring\]/i.test(item.title)) return true;
      return matchesKeywords(combined, keywords);
    })
    .map((item) => {
      const subMatch = (item.url || '').match(/\/r\/([^/]+)/i);
      const subName = subMatch ? `r/${subMatch[1]}` : 'Reddit';
      return {
        external_id: `reddit:${item.id}`,
        source: 'reddit',
        source_label: subName,
        source_url: item.url,
        title: item.title,
        raw_text: item.body,
        company_or_author: item.author || 'reddit-user',
        posted_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
      };
    });
}

async function fetchRedditOAuthPosts(multiPath, settings) {
  const auth = Buffer.from(`${settings.reddit_client_id}:${settings.reddit_client_secret}`).toString('base64');
  const tokenRes = await fetchWithTimeout('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': 'LeadPulseAI/1.0 (Agency Lead Radar)',
    },
    body: 'grant_type=client_credentials',
  });
  if (!tokenRes.ok) {
    throw new Error(`Reddit OAuth HTTP ${tokenRes.status}`);
  }
  const tokenData = await tokenRes.json();
  const accessToken = tokenData.access_token;
  if (!accessToken) throw new Error('Reddit OAuth missing access_token');

  const apiRes = await fetchWithTimeout(`https://oauth.reddit.com/r/${multiPath}/new?limit=50`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'User-Agent': 'LeadPulseAI/1.0 (Agency Lead Radar)',
    },
  });
  if (!apiRes.ok) {
    throw new Error(`Reddit OAuth API HTTP ${apiRes.status}`);
  }
  const json = await apiRes.json();
  const posts = (json?.data?.children || []).map((c) => c.data).filter(Boolean);
  return posts
    .filter((p) => {
      if (/\[for\s*hire\]/i.test(p.title || '')) return false;
      if (/\[hiring\]/i.test(p.title || '')) return true;
      return matchesKeywords(`${p.title} ${p.selftext || ''}`, settings.keywords || []);
    })
    .map((p) => ({
      external_id: `reddit:${p.id}`,
      source: 'reddit',
      source_label: `r/${p.subreddit}`,
      source_url: `https://www.reddit.com${p.permalink}`,
      title: p.title,
      raw_text: p.selftext || '',
      company_or_author: p.author ? `u/${p.author}` : 'reddit-user',
      posted_at: p.created_utc ? new Date(p.created_utc * 1000).toISOString() : new Date().toISOString(),
    }));
}

async function collectReddit(settings) {
  const subs = (settings.reddit_subreddits || []).map((s) => s.replace(/^r\//i, '').trim()).filter(Boolean);
  if (!subs.length) return [];

  const multiPath = subs.map(encodeURIComponent).join('+');

  // Prefer Official Reddit OAuth2 API when client_id + client_secret are configured
  if (settings.reddit_client_id && settings.reddit_client_secret) {
    try {
      return await fetchRedditOAuthPosts(multiPath, settings);
    } catch (err) {
      addScanLog({
        source: 'reddit-oauth',
        fetched_count: 0,
        new_leads_count: 0,
        hot_leads_count: 0,
        status: 'error',
        error_message: err.message,
      });
    }
  }

  const headers = {
    'User-Agent': 'Mozilla/5.0 (compatible; LeadPulseRSS/1.0)',
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  };

  const seen = new Set();
  const results = [];

  for (const sub of subs.slice(0, 6)) {
    const urlsToTry = [
      `https://www.reddit.com/r/${encodeURIComponent(sub)}/new.rss?limit=25`,
      `https://old.reddit.com/r/${encodeURIComponent(sub)}/new.rss?limit=25`,
    ];
    let fetchedXml = '';
    let lastStatus = '';

    for (const u of urlsToTry) {
      try {
        const res = await fetchWithTimeout(u, { headers });
        if (res.ok) {
          fetchedXml = await res.text();
          break;
        }
        lastStatus = `HTTP ${res.status}`;
      } catch (e) {
        lastStatus = e.message;
      }
    }

    if (!fetchedXml) {
      addScanLog({
        source: `reddit:r/${sub}`,
        fetched_count: 0,
        new_leads_count: 0,
        hot_leads_count: 0,
        status: 'error',
        error_message: `r/${sub} ${lastStatus}`,
      });
    } else {
      for (const item of parseRedditRssItems(fetchedXml, settings.keywords || [])) {
        if (seen.has(item.external_id)) continue;
        seen.add(item.external_id);
        results.push(item);
      }
    }
    await sleep(600);
  }

  return results;
}

const INTERNATIONAL_CURRENCIES = new Set(['USD', 'AUD', 'GBP', 'CAD', 'AED', 'EUR', 'NZD', 'SGD']);

async function collectFreelancerProjects(settings) {
  const queries = [
    'shopify',
    'wordpress website',
    'meta ads facebook ads',
    'social media marketing',
    'web developer',
  ];
  const maxAgeDays = Number(settings.max_lead_age_days || 7);
  const seen = new Set();
  const items = [];

  for (const q of queries) {
    try {
      const url = `https://www.freelancer.com/api/projects/0.1/projects/active/?query=${encodeURIComponent(q)}&limit=10&full_description=true&languages[]=en`;
      const res = await fetchWithTimeout(url, { headers: { 'User-Agent': BROWSER_UA } });
      if (!res.ok) continue;
      const json = await res.json();
      for (const p of json?.result?.projects || []) {
        if (!p?.id || seen.has(p.id)) continue;
        seen.add(p.id);
        if (p.upgrades?.fulltime) continue;

        const curr = p.currency?.code || 'USD';
        if (!INTERNATIONAL_CURRENCIES.has(curr)) continue;

        const submittedAt = p.submitdate ? new Date(p.submitdate * 1000).toISOString() : new Date().toISOString();
        if (!isFreshPost(submittedAt, maxAgeDays)) continue;

        const desc = p.description || p.preview_description || '';
        if (!matchesKeywords(`${p.title} ${desc.slice(0, 450)}`, settings.keywords || [])) continue;

        const minB = p.budget?.minimum ? `${curr} ${p.budget.minimum}` : '';
        const maxB = p.budget?.maximum ? `${p.budget.maximum}` : '';
        const budgetText = minB && maxB ? `${minB}-${maxB}` : minB;
        const bidCount = p.bid_stats?.bid_count ?? 0;

        items.push({
          external_id: `freelancer:${p.id}`,
          source: 'freelancer',
          source_label: `Freelancer (${curr})`,
          source_url: `https://www.freelancer.com/projects/${p.seo_url}`,
          title: p.title,
          raw_text: `Currency: ${curr} | Budget: ${budgetText || 'Open'} (${p.type}) | Bids so far: ${bidCount}\n\n${(p.description || p.preview_description || '').slice(0, 1500)}`,
          company_or_author: `Client (${curr})`,
          posted_at: submittedAt,
          is_job_board: true,
        });
      }
    } catch {
      // Ignore transient Freelancer API failure
    }
  }
  return items;
}

async function collectHackerNews(settings) {
  const maxAgeDays = Number(settings.max_lead_age_days || 7);
  const cutoffUnix = Math.floor((Date.now() - maxAgeDays * 24 * 60 * 60 * 1000) / 1000);
  const queries = [
    'shopify',
    'wordpress',
    'meta ads',
    'marketing agency',
    'web developer',
  ];
  const seen = new Set();
  const items = [];

  for (const q of queries) {
    // Only search HN comments (e.g. hiring/freelancer threads) to avoid generic tech news articles
    const url = `https://hn.algolia.com/api/v1/search_by_date?tags=comment&numericFilters=created_at_i>${cutoffUnix}&hitsPerPage=15&query=${encodeURIComponent(q)}`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) continue;
    const data = await res.json();
    for (const hit of data.hits || []) {
      if (seen.has(hit.objectID)) continue;
      seen.add(hit.objectID);
      const raw = stripHtml(hit.comment_text || '');
      const title = hit.story_title ? `${hit.story_title} — ${raw.slice(0, 75)}` : raw.slice(0, 90);
      if (!title || /who wants to be hired/i.test(title)) continue;
      if (!isFreshPost(hit.created_at, maxAgeDays)) continue;
      if (!matchesKeywords(`${title} ${raw.slice(0, 400)}`, settings.keywords || [])) continue;
      if (!/(\bhiring\b|\blooking\s+for\b|\bneed\s+(?:a|an|help|someone)\b|\bseeking\b)/i.test(`${title} ${raw.slice(0, 500)}`)) {
        continue;
      }
      items.push({
        external_id: `hn:${hit.objectID}`,
        source: 'hackernews',
        source_label: 'Hacker News',
        source_url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
        title,
        raw_text: raw,
        company_or_author: hit.author || 'hn-user',
        posted_at: hit.created_at || new Date().toISOString(),
      });
    }
  }
  return items;
}

async function collectContractBoards(settings) {
  const items = [];
  const maxAgeDays = Number(settings.max_lead_age_days || 7);

  // 1. Remotive — STRICTLY freelance / contract / part_time only (NO full_time)
  for (const category of ['marketing', 'software-dev']) {
    try {
      const res = await fetchWithTimeout(`https://remotive.com/api/remote-jobs?category=${category}&limit=25`);
      if (!res.ok) continue;
      const json = await res.json();
      for (const job of json.jobs || []) {
        if (!isFreshPost(job.publication_date, maxAgeDays)) continue;
        if (!FREELANCE_CONTRACT_REGEX.test(`${job.job_type || ''} ${job.title || ''}`)) continue;
        if (UNRELATED_ROLE_REGEX.test(job.title || '')) continue;
        if (!matchesKeywords(`${job.title} ${(job.tags || []).join(' ')}`, settings.keywords || [])) continue;
        items.push({
          external_id: `remotive:${job.id}`,
          source: 'remotive',
          source_label: `Remotive Contract`,
          source_url: job.url,
          title: `${job.title} — ${job.company_name}`,
          raw_text: `Location: ${job.candidate_required_location}\nJob Type: ${job.job_type}\n\n${stripHtml(job.description || '').slice(0, 1500)}`,
          company_or_author: job.company_name,
          posted_at: job.publication_date || new Date().toISOString(),
          is_job_board: true,
        });
      }
    } catch {
      // Ignore transient failure
    }
  }

  // 2. Jobicy — STRICTLY ?jobType=contract (freelance & contract only!)
  try {
    const res = await fetchWithTimeout('https://jobicy.com/api/v2/remote-jobs?count=25&jobType=contract');
    if (res.ok) {
      const json = await res.json();
      for (const job of json.jobs || []) {
        if (!isFreshPost(job.pubDate, maxAgeDays)) continue;
        if (UNRELATED_ROLE_REGEX.test(job.jobTitle || '')) continue;
        if (!matchesKeywords(`${job.jobTitle} ${(job.jobIndustry || []).join(' ')}`, settings.keywords || [])) continue;
        items.push({
          external_id: `jobicy:${job.id}`,
          source: 'jobicy',
          source_label: `Jobicy Contract (${job.jobGeo || 'Remote'})`,
          source_url: job.url,
          title: `${job.jobTitle} — ${job.companyName}`,
          raw_text: `Location: ${job.jobGeo}\nType: ${job.jobType}\n\n${stripHtml(job.jobDescription || '').slice(0, 1500)}`,
          company_or_author: job.companyName || '',
          posted_at: job.pubDate ? new Date(job.pubDate).toISOString() : new Date().toISOString(),
          is_job_board: true,
        });
      }
    }
  } catch {
    // Ignore Jobicy failure
  }

  // 3. RemoteOK & Himalayas — ONLY if title/type explicitly says freelance/contract/agency
  try {
    const res = await fetchWithTimeout('https://remoteok.com/api', { headers: { 'User-Agent': BROWSER_UA } });
    if (res.ok) {
      const rows = await res.json();
      for (const job of (Array.isArray(rows) ? rows : []).slice(1, 35)) {
        if (!job?.position || !isFreshPost(job.date, maxAgeDays)) continue;
        if (!FREELANCE_CONTRACT_REGEX.test(`${job.position} ${(job.tags || []).join(' ')}`)) continue;
        if (UNRELATED_ROLE_REGEX.test(job.position)) continue;
        if (!matchesKeywords(`${job.position} ${(job.tags || []).join(' ')}`, settings.keywords || [])) continue;
        items.push({
          external_id: `remoteok:${job.id}`,
          source: 'remoteok',
          source_label: `RemoteOK Contract`,
          source_url: job.url,
          title: `${job.position} — ${job.company}`,
          raw_text: `Location: ${job.location || 'Worldwide'}\n\n${stripHtml(job.description || '').slice(0, 1500)}`,
          company_or_author: job.company || '',
          posted_at: job.date || new Date().toISOString(),
          is_job_board: true,
        });
      }
    }
  } catch {
    // Ignore RemoteOK failure
  }

  try {
    const res = await fetchWithTimeout('https://himalayas.app/jobs/api?limit=25');
    if (res.ok) {
      const json = await res.json();
      for (const job of json.jobs || []) {
        const postedAt = job.pubDate ? new Date(job.pubDate * 1000).toISOString() : new Date().toISOString();
        if (!isFreshPost(postedAt, maxAgeDays)) continue;
        if (!FREELANCE_CONTRACT_REGEX.test(`${job.title || ''} ${job.employmentType || ''}`)) continue;
        if (UNRELATED_ROLE_REGEX.test(job.title || '')) continue;
        if (!matchesKeywords(`${job.title} ${(job.categories || []).join(' ')}`, settings.keywords || [])) continue;
        items.push({
          external_id: `himalayas:${job.guid || job.applicationLink}`,
          source: 'himalayas',
          source_label: `Himalayas Contract`,
          source_url: job.applicationLink || job.guid,
          title: `${job.title} — ${job.companyName}`,
          raw_text: `Locations: ${(job.locationRestrictions || ['Remote']).join(', ')}\n\n${stripHtml(job.description || '').slice(0, 1500)}`,
          company_or_author: job.companyName || '',
          posted_at: postedAt,
          is_job_board: true,
        });
      }
    }
  } catch {
    // Ignore Himalayas failure
  }

  return items;
}

async function collectGoogleCseAndCustomRss(settings) {
  const items = [];
  const xRayQueries = [
    {
      label: 'LinkedIn (Direct Contact)',
      q: 'site:linkedin.com/posts ("looking for" OR "need" OR "hiring") ("web developer" OR "shopify" OR "meta ads" OR "digital marketing") ("@gmail.com" OR "whatsapp" OR "email me")',
    },
    {
      label: 'Facebook (Direct Contact)',
      q: 'site:facebook.com ("looking for" OR "need") ("web developer" OR "shopify" OR "meta ads" OR "social media") ("@gmail.com" OR "whatsapp" OR "call" OR "+")',
    },
    {
      label: 'Dubai / UAE Brands',
      q: 'site:.ae ("shopify" OR "clinic" OR "real estate" OR "ecommerce" OR "skincare") ("contact" OR "info@" OR "hello@")',
      isBrandSite: true,
    },
    {
      label: 'UK / AU / SG / CA Brands',
      q: '(site:.co.uk OR site:.com.au OR site:.sg OR site:.ca) ("shopify" OR "ecommerce" OR "dental" OR "boutique") ("contact" OR "hello@")',
      isBrandSite: true,
    },
    {
      label: 'India / Europe Brands',
      q: '(site:.in OR site:.de OR site:.nl OR site:.fr) ("shopify" OR "ecommerce" OR "skincare" OR "d2c") ("contact" OR "hello@")',
      isBrandSite: true,
    },
  ];

  // 1. Serper.dev Google Search API (2,500 free queries — works for LinkedIn/X/FB + Country Brands)
  if (settings.serper_api_key) {
    for (const { label, q, isBrandSite } of xRayQueries) {
      try {
        const res = await fetchWithTimeout('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': settings.serper_api_key,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ q, ...(isBrandSite ? {} : { tbs: 'qdr:w' }), num: 8 }),
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          addScanLog({
            source: `serper:${label}`,
            fetched_count: 0,
            new_leads_count: 0,
            hot_leads_count: 0,
            status: 'error',
            error_message: `HTTP ${res.status}: ${errText.slice(0, 120)}`,
          });
          continue;
        }
        const json = await res.json();
        for (const r of json.organic || []) {
          const isSocial = /linkedin\.com|facebook\.com|x\.com|twitter\.com|reddit\.com/i.test(r.link);
          items.push({
            external_id: `serper:${r.link}`,
            source: 'google_search',
            source_label: label,
            source_url: r.link,
            website_url: isSocial ? '' : r.link,
            is_job_board: Boolean(isBrandSite && !isSocial),
            title: r.title,
            raw_text: r.snippet || '',
            company_or_author: new URL(r.link).hostname,
            posted_at: new Date().toISOString(),
          });
        }
      } catch (err) {
        addScanLog({
          source: `serper:${label}`,
          fetched_count: 0,
          new_leads_count: 0,
          hot_leads_count: 0,
          status: 'error',
          error_message: err.message,
        });
      }
    }
  }

  // 2. Optional Google Custom Search API (X-Ray LinkedIn, X/Twitter, Facebook & Web posts from last 7d)
  if (settings.google_cse_api_key && settings.google_cse_cx) {
    for (const { label, q } of xRayQueries) {
      try {
        const url = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(settings.google_cse_api_key)}&cx=${encodeURIComponent(settings.google_cse_cx)}&dateRestrict=d7&q=${encodeURIComponent(q)}`;
        const res = await fetchWithTimeout(url);
        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          addScanLog({
            source: `gcse:${label}`,
            fetched_count: 0,
            new_leads_count: 0,
            hot_leads_count: 0,
            status: 'error',
            error_message: `HTTP ${res.status}: ${errText.slice(0, 120)}`,
          });
          continue;
        }
        const json = await res.json();
        for (const r of json.items || []) {
          items.push({
            external_id: `gcse:${r.link}`,
            source: 'google_cse',
            source_label: label,
            source_url: r.link,
            title: r.title,
            raw_text: r.snippet || '',
            company_or_author: new URL(r.link).hostname,
            posted_at: new Date().toISOString(),
          });
        }
      } catch (err) {
        addScanLog({
          source: `gcse:${label}`,
          fetched_count: 0,
          new_leads_count: 0,
          hot_leads_count: 0,
          status: 'error',
          error_message: err.message,
        });
      }
    }
  }

  // Custom RSS feeds added by user
  for (const rssUrl of settings.custom_rss_urls || []) {
    try {
      const res = await fetchWithTimeout(rssUrl, { headers: { 'User-Agent': 'LeadPulseAI/1.0' } });
      if (!res.ok) continue;
      const xml = await res.text();
      for (const item of parseRssOrAtomItems(xml).slice(0, 20)) {
        items.push({
          external_id: `rss:${item.id}`,
          source: 'custom_rss',
          source_label: new URL(rssUrl).hostname,
          source_url: item.url,
          title: item.title,
          raw_text: item.body.slice(0, 1500),
          company_or_author: item.author || '',
          posted_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
        });
      }
    } catch {
      // Ignore individual custom RSS errors
    }
  }

  return items;
}

/**
 * Discover newly launched startups & brands (Show HN / Product Hunt) that have a real website,
 * audit them for Meta Pixel / speed / SEO gaps, and extract MX-verified contact emails.
 */
async function collectDirectStartupLaunches(settings) {
  const maxAgeDays = Number(settings.max_lead_age_days || 7);
  const cutoffUnix = Math.floor((Date.now() - maxAgeDays * 24 * 60 * 60 * 1000) / 1000);
  const candidates = [];

  // 1. Hacker News Show HN recent launches with external website URLs
  try {
    const url = `https://hn.algolia.com/api/v1/search_by_date?tags=show_hn&numericFilters=created_at_i>${cutoffUnix}&hitsPerPage=18`;
    const res = await fetchWithTimeout(url);
    if (res.ok) {
      const json = await res.json();
      for (const hit of json.hits || []) {
        if (!hit.url || /github\.com|youtube\.com|youtu\.be|medium\.com/i.test(hit.url)) continue;
        candidates.push({
          external_id: `showhn:${hit.objectID}`,
          source: 'startup_launch',
          source_label: 'Show HN Launch',
          source_url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
          website_url: hit.url,
          title: (hit.title || '').replace(/^Show HN:\s*/i, ''),
          raw_text: stripHtml(hit.story_text || '') || `Newly launched product at ${hit.url}`,
          company_or_author: hit.author || '',
          posted_at: hit.created_at || new Date().toISOString(),
        });
      }
    }
  } catch {
    // Ignore transient HN error
  }

  // Enrich up to 8 candidates per scan with live website audit + MX-verified email
  const enriched = [];
  for (const item of candidates.slice(0, 8)) {
    try {
      const [audit, emailRes] = await Promise.all([
        auditWebsite(item.website_url).catch(() => null),
        findAndVerifyEmails(item.website_url).catch(() => null),
      ]);
      const verifiedEmail = emailRes?.bestEmail || '';
      if (!verifiedEmail) continue; // Only surface direct-email-ready leads!
      enriched.push({
        ...item,
        contact_info: verifiedEmail,
        website_url: audit?.url || item.website_url,
        audit_data: audit,
        is_job_board: true,
        raw_text: `${item.raw_text}\n\nVerified Email: ${verifiedEmail} (${emailRes.mxHost})\nWebsite: ${audit?.url || item.website_url}\nAudit Findings: ${(audit?.findings || []).join(' ')}`,
      });
    } catch {
      // Skip unreachable sites
    }
  }

  return enriched;
}

/**
 * Run all configured collectors, qualify with AI, store new leads, and trigger instant alerts.
 */
export async function runFullLeadScan() {
  const settings = getSettings();
  const collectors = [
    { name: 'direct_launches', fn: () => collectDirectStartupLaunches(settings) },
    { name: 'reddit', fn: () => collectReddit(settings) },
    { name: 'hackernews', fn: () => collectHackerNews(settings) },
    { name: 'contract_boards', fn: () => collectContractBoards(settings) },
    { name: 'google_and_rss', fn: () => collectGoogleCseAndCustomRss(settings) },
  ];
  if (settings.enable_freelancer_bidding) {
    collectors.push({ name: 'freelancer', fn: () => collectFreelancerProjects(settings) });
  }

  const summary = {
    totalFetched: 0,
    newLeads: 0,
    hotLeads: 0,
    alertsSent: 0,
    sources: [],
  };

  for (const col of collectors) {
    let fetched = [];
    try {
      fetched = await col.fn();
    } catch (err) {
      addScanLog({
        source: col.name,
        fetched_count: 0,
        new_leads_count: 0,
        hot_leads_count: 0,
        status: 'error',
        error_message: err.message,
      });
      summary.sources.push({ source: col.name, status: 'error', error: err.message });
      continue;
    }

    let sourceNew = 0;
    let sourceHot = 0;

    for (const rawItem of fetched) {
      if (!isFreshPost(rawItem.posted_at, settings.max_lead_age_days || 7)) continue;
      summary.totalFetched += 1;
      let aiData = await qualifyAndEnrichLead(rawItem, settings);

      // Auto-enrich company details (MX-verified email, social links, tech stack & Meta Pixel audit)
      // for any qualified buyer lead that includes a company website URL
      const siteUrl = rawItem.website_url || aiData.website_url;
      if (aiData.is_buyer && siteUrl && !rawItem.audit_data) {
        const [audit, emailRes] = await Promise.all([
          auditWebsite(siteUrl).catch(() => null),
          !aiData.contact_info ? findAndVerifyEmails(siteUrl).catch(() => null) : Promise.resolve(null),
        ]);
        if (audit) {
          aiData = {
            ...aiData,
            website_url: audit.url || siteUrl,
            audit_data: audit,
            contact_info:
              aiData.contact_info ||
              emailRes?.bestEmail ||
              audit.emails?.[0] ||
              emailRes?.bestPhone ||
              audit.phones?.[0] ||
              '',
          };
        }
      }

      // Skip non-buyers, self-promoters, and excluded regions (Pakistan/Bangladesh/etc.)
      if (!aiData.is_buyer) {
        continue;
      }

      // Skip leads outside target countries (allow GLOBAL only if it's a verified-email startup launch)
      if (
        settings.strict_target_countries !== false &&
        !ALLOWED_TARGET_COUNTRIES.has(aiData.country) &&
        rawItem.source !== 'startup_launch'
      ) {
        continue;
      }

      // Skip leads that have neither Email nor Phone when require_contact_only is enabled
      const hasDirectContact = Boolean(
        (aiData.contact_info && (aiData.contact_info.includes('@') || /\d{7,}/.test(aiData.contact_info))) ||
          aiData.audit_data?.phones?.length
      );
      if (settings.require_contact_only !== false && !hasDirectContact) {
        continue;
      }

      const { inserted, lead } = insertLeadIfNew({
        ...rawItem,
        ...aiData,
      });

      if (inserted) {
        sourceNew += 1;
        summary.newLeads += 1;
        if (lead.is_buyer && lead.hotness_score >= Number(settings.min_alert_score || 7)) {
          sourceHot += 1;
          summary.hotLeads += 1;
          const alerted = await sendHotLeadAlert(lead, settings);
          if (alerted) summary.alertsSent += 1;
        }

        // Auto-Email Autopilot: immediately send requirement-tailored pitch when a new lead with valid email arrives
        if (
          settings.auto_outreach_enabled &&
          lead.is_buyer &&
          lead.hotness_score >= Number(settings.min_auto_outreach_score || 7) &&
          lead.contact_info?.includes('@') &&
          !hasEmailedAddressBefore(lead.contact_info) &&
          getAutoEmailsSentToday() < Math.min(50, Number(settings.max_auto_emails_per_day || 20))
        ) {
          try {
            const rawPitch = lead.ai_pitch_email || '';
            const subjMatch = rawPitch.match(/^Subject:\s*(.+?)(?:\r?\n){1,2}([\s\S]*)$/i);
            const subject = subjMatch ? subjMatch[1].trim() : `Quick idea for ${lead.title.slice(0, 60)}`;
            const body = subjMatch ? subjMatch[2].trim() : rawPitch;

            await sendOutreachEmail({
              to: lead.contact_info,
              subject,
              body,
              providedSettings: settings,
            });

            const now = new Date();
            const nextFollowup = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000).toISOString();
            updateLead(lead.id, {
              status: 'approached',
              approach_channel: 'Email',
              last_approached_at: now.toISOString(),
              next_followup_at: nextFollowup,
              followup_step: 1,
            });
            addActivity(lead.id, {
              type: 'approached',
              channel: 'Email',
              message_sent: `To: ${lead.contact_info}\nSubject: ${subject}\n\n${body}`,
              note: `Auto-emailed immediately on capture to ${lead.contact_info} (2-day follow-up scheduled)`,
            });
            summary.autoEmailsSent = (summary.autoEmailsSent || 0) + 1;
          } catch (err) {
            addActivity(lead.id, {
              type: 'note',
              channel: 'Email',
              note: `Auto-email skipped: ${err.message}`,
            });
          }
        }
      }
    }

    addScanLog({
      source: col.name,
      fetched_count: fetched.length,
      new_leads_count: sourceNew,
      hot_leads_count: sourceHot,
      status: 'ok',
    });

    summary.sources.push({
      source: col.name,
      fetched: fetched.length,
      newLeads: sourceNew,
      hotLeads: sourceHot,
      status: 'ok',
    });
  }

  return summary;
}
