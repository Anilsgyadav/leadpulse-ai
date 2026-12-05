const COUNTRY_PATTERNS = [
  { code: 'UAE', regex: /\b(dubai|uae|abu dhabi|sharjah|emirates|aed|dirham)\b|\.ae\b/i },
  { code: 'IN', regex: /\b(india|mumbai|delhi|bangalore|bengaluru|pune|hyderabad|chennai|inr)\b|\.in\b/i },
  { code: 'SG', regex: /\b(singapore|sgd)\b|\.sg\b/i },
  { code: 'CN', regex: /\b(china|beijing|shanghai|shenzhen|rmb|cny)\b|\.cn\b/i },
  { code: 'JP', regex: /\b(japan|tokyo|osaka|jpy|yen)\b|\.jp\b/i },
  { code: 'RU', regex: /\b(russia|moscow|st petersburg|rub)\b|\.ru\b/i },
  { code: 'ID', regex: /\b(indonesia|jakarta|bali|idr)\b|\.id\b/i },
  { code: 'TH', regex: /\b(thailand|bangkok|phuket|thb)\b|\.th\b/i },
  { code: 'MY', regex: /\b(malaysia|kuala lumpur|myr)\b|\.my\b/i },
  { code: 'EG', regex: /\b(egypt|cairo|alexandria|egp)\b|\.eg\b/i },
  { code: 'ZA', regex: /\b(south africa|cape town|johannesburg|durban|zar)\b|\.za\b/i },
  { code: 'AR', regex: /\b(argentina|buenos aires|ars)\b|\.ar\b/i },
  { code: 'BR', regex: /\b(brazil|brasil|sao paulo|rio de janeiro|brl)\b|\.br\b/i },
  { code: 'AU', regex: /\b(australia|australian|sydney|melbourne|brisbane|perth|adelaide|aud|a\$)\b|\.au\b/i },
  { code: 'CA', regex: /\b(canada|canadian|toronto|vancouver|montreal|calgary|ottawa|cad|c\$)\b|\.ca\b/i },
  { code: 'US', regex: /\b(usa|u\.s\.|united states|new york|california|los angeles|texas|austin|miami|florida|chicago|seattle|nyc|est|pst|usd|mexico)\b|\.us\b/i },
  { code: 'UK', regex: /\b(uk|united kingdom|england|london|manchester|birmingham|scotland|gbp|£)\b|\.uk\b/i },
  { code: 'EU', regex: /\b(europe|germany|berlin|munich|france|paris|netherlands|amsterdam|spain|madrid|barcelona|italy|milan|rome|poland|sweden|switzerland|zurich|belgium|austria|ireland|dublin|portugal|lisbon|eur|€)\b|\.(de|fr|nl|es|it|pl|se|ch|be|at|ie|pt|eu)\b/i },
];

export const ALLOWED_TARGET_COUNTRIES = new Set([
  'UAE', 'IN', 'SG', 'CN', 'JP', 'RU', 'ID', 'TH', 'MY',
  'EG', 'ZA', 'AR', 'BR', 'AU', 'CA', 'US', 'UK', 'EU',
]);

const EXCLUDED_COUNTRY_REGEX = /(\+92|\+880|\b(pakistan|pakistani|bangladesh|bangladeshi|karachi|lahore|islamabad|rawalpindi|faisalabad|multan|peshawar|quetta|dhaka|chittagong|sylhet|khulna|pkr|bdt|nigeria|kenya|ghana|colombia|peru|chile|venezuela|sri lanka|nepal)\b|\.(pk|bd|ng|ke|gh|co|pe|cl|ve|lk|np)\b)/i;

const SERVICE_PATTERNS = [
  { name: 'Web Dev', regex: /\b(web\s*dev|website|web\s*design|landing\s*page|frontend|full[\s-]*stack|react|next\.?js|webflow|redesign)\b/i },
  { name: 'Shopify', regex: /\b(shopify|e-?commerce|online\s*store|woocommerce|dropship)\b/i },
  { name: 'WordPress', regex: /\b(wordpress|wp|elementor)\b/i },
  { name: 'Meta Ads', regex: /\b(meta\s*ads|facebook\s*ads|fb\s*ads|instagram\s*ads|paid\s*social|media\s*buyer|roas|ad\s*creative|pixel)\b/i },
  { name: 'Social Media', regex: /\b(social\s*media|smm|instagram|tiktok|reels|content\s*creation|social\s*manager)\b/i },
  { name: 'SEO', regex: /\b(seo|google\s*ads|ppc|sem|search\s*ranking|backlinks)\b/i },
  { name: 'Full Digital Marketing', regex: /\b(digital\s*marketing|marketing\s*agency|growth\s*marketing|lead\s*generation|funnel)\b/i },
];

const SELLER_REGEX = /(\[for\s*hire\]|\bfor\s*hire\b|\bwho\s*wants\s*to\s*be\s*hired\b|\bseeking\s*(?:employment|a\s*role|full[\s-]*time\s*job)\b|\bopen\s*to\s*work\b|\bi\s*(?:am|'m)\s*a\s*(?:freelance|web|shopify|marketing|seo|social)|\boffering\s*(?:my|our)\s*services|\bavailable\s*for\s*(?:work|projects|hire)|\bcheck\s*out\s*my\s*portfolio|\bdm\s*me\s*if\s*you\s*need\b|\bwe\s*are\s*a\s*digital\s*marketing\s*agency\b)/i;
const FULL_TIME_EMPLOYEE_REGEX = /\b(full[\s-]*time\s*(?:employee|role|position|opportunity|job|staff)|permanent\s*(?:role|position)|401k|health\s*insurance|paid\s*time\s*off|w-?2\s*employee)\b/i;
const FREELANCE_PROJECT_REGEX = /(\[hiring\]|\bfreelance|\bcontractor\b|\bcontract\b|\bproject\b|\bagency\b|\bconsultant\b|\bretainer\b|\boutsourc|\bpart[\s-]*time\b|\bbuild\s*(?:me|us|our|a)\b|\bredesign\b|\bfix\s*(?:my|our)\b|\bneed\s*(?:help|someone|a\s*website|ads)\b)/i;
const BUYER_REGEX = /(\[hiring\]|\blooking\s*(?:for|to\s*hire)\b|\bneed\s*(?:a|an|someone|help\s*with)\b|\bseeking\s*(?:a|an)\b|\brecommend(?:ations)?\s*(?:for|a)\b|\banyone\s*know\s*(?:a|any)\b|\bhiring\b|\bwant\s*to\s*build\b|\bneed\s*(?:redesign|website|ads|agency)\b|\bbudget\b|\bquote\b)/i;

export function detectCountry(text) {
  for (const { code, regex } of COUNTRY_PATTERNS) {
    if (regex.test(text)) return code;
  }
  return 'GLOBAL';
}

export function detectServices(text) {
  const matched = SERVICE_PATTERNS.filter((s) => s.regex.test(text)).map((s) => s.name);
  return matched.length ? matched : ['Full Digital Marketing'];
}

export function extractContactAndWebsite(text) {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/);
  const urlMatches = [...text.matchAll(/https?:\/\/[^\s)>"']+/gi)]
    .map((m) => m[0])
    .filter((u) => !/(reddit\.com|redd\.it|imgur\.com|giphy\.com)/i.test(u));

  return {
    email: emailMatch ? emailMatch[0] : '',
    phone: phoneMatch ? phoneMatch[0].trim() : '',
    website: urlMatches[0] || '',
  };
}

const DEFAULT_SIGNATURE = 'Best Regards,\nShruti Ghule\n+918356077430';

function getSignature(settings) {
  return (settings?.email_signature || DEFAULT_SIGNATURE).trim();
}

function ensureSignature(text = '', signature = DEFAULT_SIGNATURE) {
  const clean = text.trim();
  if (!clean) return clean;
  if (/shruti\s+ghule/i.test(clean) && /\+918356077430/.test(clean)) {
    return clean;
  }
  const stripped = clean.replace(/\n*(?:Best(?:\s+Regards)?|Regards|Thanks),?\s*$/i, '').trim();
  return `${stripped}\n\n${signature}`;
}

function cleanGreetingName(companyOrAuthor = '') {
  const raw = (companyOrAuthor || '').trim();
  if (!raw || /^client\s*\(/i.test(raw) || /^unknown$/i.test(raw) || /^hn-user$/i.test(raw)) {
    return 'there';
  }
  return raw.replace(/^u\//, '');
}

function cleanBrandLabel(auditData, title = '') {
  if (auditData?.domain) return auditData.domain.replace(/^www\./i, '');
  return title
    .replace(/^\[hiring\]\s*/i, '')
    .replace(/^show\s+hn:\s*/i, '')
    .split(/\s+[—–|-]\s+/)[0]
    .trim()
    .slice(0, 42);
}

function buildRequirementTailoredCopy({ title = '', rawText = '', services = [], country = 'GLOBAL', auditData = null, angle = '' }) {
  const text = `${title} ${rawText} ${auditData?.title || ''} ${auditData?.metaDescription || ''}`.toLowerCase();
  const focus = (angle || services[0] || 'Web Dev').toLowerCase();
  const regionLabel = country === 'GLOBAL' ? 'your market' : country;
  const brand = cleanBrandLabel(auditData, title);
  const hasPixelGap = auditData && !auditData.hasMetaPixel;
  const hasSpeedGap = auditData && auditData.responseTimeMs > 1500;
  const tech = auditData?.techStack?.[0] && auditData.techStack[0] !== 'Custom / Other' ? auditData.techStack[0] : '';

  let subjectFocus = '';
  let openingLine = '';
  let strategyParagraph = '';
  let closingCta = '';
  let deliverables = '';

  if (/\b(dental|clinic|medical|health|doctor|dermat|physio)\b/.test(text)) {
    subjectFocus = `Patient acquisition & booking flow for ${brand}`;
    openingLine = `I came across ${brand} while researching clinics in ${regionLabel} and took a closer look at how new patients currently discover and book with you.`;
    strategyParagraph = `Clinics we work with typically see the strongest ROI when mobile appointment booking takes under 30 seconds and local Meta/Google campaigns target high-intent treatments rather than generic awareness.${hasPixelGap ? ` I also noticed ${brand} is currently missing Meta Pixel tracking, which means interested visitors aren't being retargeted.` : ''}`;
    closingCta = `Would you be open to a brief 10-minute call this week to walk through a few patient-booking improvements for ${brand}?`;
    deliverables = 'patient-booking UX, local SEO, and Meta Ads';
  } else if (/\b(real estate|property|realtor|villa|apartment|developer)\b/.test(text)) {
    subjectFocus = `Direct buyer & investor inquiries for ${brand}`;
    openingLine = `I was looking through ${brand}'s property presence in ${regionLabel} and noticed a clear opportunity to capture more direct buyer inquiries without relying on portal aggregators.`;
    strategyParagraph = `Pairing fast, dedicated project landing pages with WhatsApp click-to-chat Meta Ads lets serious buyers message your sales desk immediately.${hasPixelGap ? ` Right now, ${brand} doesn't have Meta retargeting active, so warm property browsers are slipping away.` : ''}`;
    closingCta = `If generating more qualified property inquiries is on your radar this month, happy to send over a 3-point funnel outline for ${brand}.`;
    deliverables = 'property landing funnels and Meta lead campaigns';
  } else if (focus.includes('shopify') || /\b(shopify|skincare|beauty|fashion|jewel|boutique|online store|e-?commerce|d2c|woocommerce)\b/.test(text)) {
    subjectFocus = `${brand} — store conversion & paid growth`;
    openingLine = `I spent a few minutes browsing ${brand}${tech ? ` (${tech})` : ''} and really like the product positioning.`;
    strategyParagraph = `For D2C stores, the fastest revenue lift usually comes from tightening above-the-fold product page clarity, speeding up mobile checkout, and running structured Meta Ads creative testing.${hasPixelGap ? ` I also noticed ${brand} doesn't have a Meta Pixel firing yet — setting up Pixel + CAPI will immediately unlock retargeting and accurate ROAS tracking.` : hasSpeedGap ? ` Your initial page load (${auditData.responseTimeMs}ms) also has room to be noticeably snappier on mobile.` : ''}`;
    closingCta = `Open to me sending over 3 specific CRO & ad-angle ideas tailored to ${brand}?`;
    deliverables = 'e-commerce CRO, Meta Ads, and conversion tracking';
  } else if (focus.includes('meta ads') || /\b(meta ads|facebook ads|instagram ads|paid media|campaign manager|roas)\b/.test(text)) {
    subjectFocus = `Paid social & ROAS strategy for ${brand}`;
    openingLine = `I saw your requirement for Meta Ads support and wanted to share how we approach scaling campaigns in ${regionLabel}.`;
    strategyParagraph = `Instead of burning budget on guesswork, we pair clean Pixel/CAPI event tracking with weekly creative hook testing (UGC + static winners) and dedicated landing pages built to convert cold traffic profitably.${auditData?.findings?.[0] ? ` On the technical side, ${auditData.findings[0].toLowerCase()}` : ''}`;
    closingCta = `Happy to share a quick creative & funnel audit for your current setup — shall I send that over?`;
    deliverables = 'Meta Ads management, creatives, and funnel tracking';
  } else if (focus.includes('seo') || /\b(seo|law firm|attorney|legal|ranking|organic)\b/.test(text)) {
    subjectFocus = `Search visibility & client leads for ${brand}`;
    openingLine = `I read through your website and SEO requirement and wanted to reach out with a focused perspective.`;
    strategyParagraph = `For service firms, ranking well only pays off when visitors land on fast, high-trust pages with clear consultation CTAs. We combine clean responsive web architecture, technical/local SEO, and conversion tracking so every inbound click is measurable.`;
    closingCta = `Would it be helpful if I put together a concise scope, timeline, and SEO roadmap for your review?`;
    deliverables = 'responsive web build, technical/local SEO, and lead tracking';
  } else if (focus.includes('social media') || /\b(social media|ugc|reels|instagram|tiktok|content)\b/.test(text)) {
    subjectFocus = `Content & social growth ideas for ${brand}`;
    openingLine = `I saw you're looking for social media support and wanted to share how we help brands turn content into actual pipeline.`;
    strategyParagraph = `Beyond consistent posting, we build repeatable short-form Reels/TikTok hooks, clean brand visuals, and paid amplification so your social channels drive measurable traffic and inbound inquiries in ${regionLabel}.`;
    closingCta = `If you're still finalizing a partner, happy to send over sample content angles tailored to your niche.`;
    deliverables = 'short-form content, brand design, and paid social';
  } else if (/\b(ai|saas|app|chatbot|full[\s-]*stack|frontend|react|next|platform)\b/.test(text)) {
    subjectFocus = `Product UX & growth for ${brand}`;
    openingLine = `I checked out ${brand}${auditData?.title ? ` (${auditData.title.slice(0, 50)})` : ''} — looks like a genuinely useful product.`;
    strategyParagraph = `Early-stage software products often lose signups not because of the product itself, but because of friction in the hero messaging, onboarding flow, or missing analytics/retargeting.${hasPixelGap ? ` I noticed ${brand} doesn't have retargeting or conversion pixels active yet, which is an easy win once traffic starts coming in.` : ''}`;
    closingCta = `If you'd like an outside perspective on landing page conversion or acquisition setup, happy to share a few concise notes.`;
    deliverables = 'product landing UX, frontend polish, and growth tracking';
  } else {
    subjectFocus = `Growth & web strategy for ${brand}`;
    openingLine = `I came across ${brand} and reviewed your current digital requirements in ${regionLabel}.`;
    strategyParagraph = `Our team handles ${services.slice(0, 2).join(' and ')} end-to-end — focusing on fast execution, clean design, and measurable conversion tracking rather than vanity metrics.${auditData?.findings?.[0] ? ` One quick observation: ${auditData.findings[0]}` : ''}`;
    closingCta = `Let me know if you'd like to discuss scope and next steps over a quick call this week.`;
    deliverables = `${services.slice(0, 2).join(' and ')}`;
  }

  return { subjectFocus, openingLine, strategyParagraph, closingCta, deliverables };
}

function buildHeuristicAnalysis(
  { title = '', raw_text = '', source_label = '', company_or_author = '', audit_data = null, is_job_board = false },
  settings = {}
) {
  const combined = `${title}\n${raw_text}`.trim();
  const isSeller = SELLER_REGEX.test(combined) && !/\[hiring\]/i.test(combined);
  const isExcludedGeo = EXCLUDED_COUNTRY_REGEX.test(combined);
  const isFullTimeEmployee = FULL_TIME_EMPLOYEE_REGEX.test(combined) && !FREELANCE_PROJECT_REGEX.test(title);
  const hasBuyerIntent = BUYER_REGEX.test(combined) || Boolean(audit_data) || Boolean(is_job_board);

  const country = detectCountry(combined);
  const services = audit_data?.recommendedServices?.length
    ? audit_data.recommendedServices
    : detectServices(combined);
  const { email, phone, website } = extractContactAndWebsite(combined);

  const budgetMatch = combined.match(/(\$|£|€|aed|aud|cad|usd)\s?\d[\d,]*(?:\s*-\s*\d[\d,]*)?(?:k|\/mo|\/hr|\/hour)?/i);
  const urgentMatch = /\b(urgent|asap|this week|immediately|right now|today|ready to start)\b/i.test(combined);

  let score = 4;
  if (hasBuyerIntent) score += 2;
  if (country !== 'GLOBAL') score += 2;
  if (budgetMatch) score += 1;
  if (urgentMatch) score += 1;
  if (email || website) score += 1;
  if (audit_data) score = Math.max(score, audit_data.opportunityScore || 8);
  score = Math.max(1, Math.min(10, score));

  const isBuyer = !isSeller && !isExcludedGeo && !isFullTimeEmployee && (hasBuyerIntent || score >= 6);
  const signature = getSignature(settings);

  const urgencyParts = [];
  if (urgentMatch) urgencyParts.push('Urgent timeline mentioned');
  if (budgetMatch) urgencyParts.push(`Budget signal (${budgetMatch[0]})`);
  if (country !== 'GLOBAL') urgencyParts.push(`Target region (${country})`);
  if (audit_data?.findings?.length) urgencyParts.push(`${audit_data.findings.length} website/tracking gaps found`);

  const { subjectFocus, openingLine, strategyParagraph, closingCta } = buildRequirementTailoredCopy({
    title,
    rawText: raw_text,
    services,
    country,
    auditData: audit_data,
  });

  const ai_summary = audit_data
    ? `Prospect ${audit_data.domain}: ${audit_data.findings[0] || 'Ready for conversion/ads optimization.'}`
    : `Looking for ${services.join(', ')}${country !== 'GLOBAL' ? ` in ${country}` : ''}${budgetMatch ? ` (${budgetMatch[0]})` : ''}.`;

  const ai_pitch_email = `Subject: ${subjectFocus}

Hi,

${openingLine}

${strategyParagraph}

${closingCta}

${signature}`;

  const ai_pitch_dm = `Hi, ${openingLine} ${strategyParagraph}`;

  const ai_pitch_whatsapp = `Hi, ${openingLine}\n\n${strategyParagraph}\n\n${closingCta}\n\n${signature}`;

  return {
    is_buyer: isBuyer,
    country,
    services_needed: services,
    hotness_score: isBuyer ? score : 2,
    urgency_reason: urgencyParts.join(' • ') || (source_label ? `Fresh post on ${source_label}` : 'Active requirement'),
    budget_signal: budgetMatch ? budgetMatch[0] : '',
    contact_info: email || phone || '',
    website_url: website || audit_data?.url || '',
    ai_summary,
    ai_pitch_email,
    ai_pitch_dm,
    ai_pitch_whatsapp,
  };
}

async function callGeminiJson(prompt, apiKey, model = 'gemini-2.5-flash') {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.35,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Empty Gemini response');
  return JSON.parse(text);
}

async function callOpenAiCompatibleJson(endpoint, prompt, apiKey, model, label = 'OpenAI') {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      temperature: 0.35,
      messages: [
        { role: 'system', content: 'You are an expert B2B lead qualification and outreach assistant. Always return valid JSON.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`${label} error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error(`Empty ${label} response`);
  return JSON.parse(text);
}

function hasActiveLlmKey(settings) {
  return Boolean(
    (settings.ai_provider === 'gemini' && settings.gemini_api_key) ||
      (settings.ai_provider === 'groq' && settings.groq_api_key) ||
      (settings.ai_provider === 'openai' && settings.openai_api_key)
  );
}

async function runLlmJson(prompt, settings) {
  if (settings.ai_provider === 'gemini' && settings.gemini_api_key) {
    return callGeminiJson(prompt, settings.gemini_api_key, settings.gemini_model || 'gemini-2.5-flash');
  }
  if (settings.ai_provider === 'groq' && settings.groq_api_key) {
    return callOpenAiCompatibleJson(
      'https://api.groq.com/openai/v1/chat/completions',
      prompt,
      settings.groq_api_key,
      settings.groq_model || 'llama-3.3-70b-versatile',
      'Groq'
    );
  }
  if (settings.ai_provider === 'openai' && settings.openai_api_key) {
    return callOpenAiCompatibleJson(
      'https://api.openai.com/v1/chat/completions',
      prompt,
      settings.openai_api_key,
      settings.openai_model || 'gpt-4o-mini',
      'OpenAI'
    );
  }
  return null;
}

/**
 * Qualify a raw lead/post and produce scores + tailored Email/DM/WhatsApp pitches.
 */
export async function qualifyAndEnrichLead(leadInput, settings = {}) {
  const heuristic = buildHeuristicAnalysis(leadInput, settings);
  const signature = getSignature(settings);

  // Skip LLM spend on obvious self-promoters
  if (!heuristic.is_buyer && settings.ai_provider !== 'builtin') {
    return heuristic;
  }

  if (settings.ai_provider === 'builtin' || !hasActiveLlmKey(settings)) {
    return heuristic;
  }

  const prompt = `Analyze this potential client lead for a full-service Web Development & Digital Marketing agency (${settings.agency_services}).
Target regions:
- Asia: UAE/Dubai, India, Singapore, Indonesia, Thailand, Malaysia, China, Japan, Russia (EXCLUDE Pakistan and Bangladesh — set is_buyer=false for them).
- Africa: ONLY Egypt (EG) and South Africa (ZA).
- South America: ONLY Argentina (AR) and Brazil (BR).
- North America: ALL countries (US, CA, MX, etc.).
- Europe: ALL countries (UK, EU, etc.).
- Australia (AU).

Lead Source: ${leadInput.source_label || leadInput.source || 'web'}
Author/Company: ${leadInput.company_or_author || 'Unknown'}
Title: ${leadInput.title || ''}
Body: ${(leadInput.raw_text || '').slice(0, 2500)}
${leadInput.audit_data ? `Website Audit Findings: ${JSON.stringify(leadInput.audit_data.findings)}` : ''}

Return strictly a JSON object with these keys:
{
  "is_buyer": boolean (true ONLY if someone wants to hire a freelancer, contractor, or agency for a project/retainer; false for full-time salaried employee jobs, self-promoters, or spam),
  "country": "AU" | "CA" | "UAE" | "UK" | "US" | "GLOBAL",
  "services_needed": string[] (choose from: "Web Dev", "Shopify", "WordPress", "Meta Ads", "Social Media", "SEO", "Full Digital Marketing"),
  "hotness_score": number (1 to 10, where 8-10 = urgent clear buyer in target country),
  "urgency_reason": string (short explanation),
  "budget_signal": string (any mentioned budget or empty string),
  "contact_info": string (email/phone/handle if found, else empty string),
  "website_url": string (URL if found, else empty string),
  "ai_summary": string (1 crisp sentence summarizing exact need),
  "ai_pitch_email": string (Subject line + executive, natural B2B cold email starting with "Hi," and nothing after Hi. Never quote the raw post title in quotation marks, never use generic filler like "reliable partner" or "2-minute breakdown". Reference their exact product/business/gap and give 1-2 specific high-value ideas, ending with:\n${signature}),
  "ai_pitch_dm": string (crisp 3-line conversational DM starting with "Hi," tailored to their requirement),
  "ai_pitch_whatsapp": string (friendly concise WhatsApp outreach starting with "Hi," ending with:\n${signature})
}`;

  try {
    const aiResult = await runLlmJson(prompt, settings);
    if (!aiResult) return heuristic;
    return {
      ...heuristic,
      ...aiResult,
      ai_pitch_email: ensureSignature(aiResult.ai_pitch_email || heuristic.ai_pitch_email, signature),
      ai_pitch_whatsapp: ensureSignature(aiResult.ai_pitch_whatsapp || heuristic.ai_pitch_whatsapp, signature),
      hotness_score: Math.max(1, Math.min(10, Number(aiResult.hotness_score || heuristic.hotness_score))),
      services_needed: Array.isArray(aiResult.services_needed) && aiResult.services_needed.length
        ? aiResult.services_needed
        : heuristic.services_needed,
    };
  } catch (err) {
    console.warn('[AI] Falling back to heuristic scorer:', err.message);
    return heuristic;
  }
}

/**
 * Generate a tailored follow-up or angle-specific pitch inside the CRM drawer.
 */
export async function generateCustomPitch({ lead, channel = 'Email', angle = 'Full Digital Marketing', isFollowup = false, settings = {} }) {
  const step = Number(lead.followup_step || 0) + 1;
  const name = cleanGreetingName(lead.company_or_author);
  const region = lead.country && lead.country !== 'GLOBAL' ? lead.country : 'your market';
  const signature = getSignature(settings);

  const fallbackFollowups = {
    1: `Hi,\n\nJust bumping this up in case my earlier message got buried! Happy to send over a quick 2-min plan for your ${angle} requirement whenever convenient.`,
    2: `Hi,\n\nQuick thought on "${lead.title.slice(0, 60)}": most brands we work with in ${region} see the biggest lift by tightening their conversion flow & tracking first. Want me to send 2–3 tailored ideas for your setup?`,
    3: `Hi,\n\nTotally understand if priorities shifted! I'll close the loop on my side for now — feel free to reach out anytime you need help with ${angle}. Wishing you great growth ahead!`,
  };

  if (settings.ai_provider === 'builtin' || !hasActiveLlmKey(settings)) {
    if (isFollowup) {
      const base = fallbackFollowups[Math.min(3, step)] || fallbackFollowups[2];
      return {
        pitch: channel === 'Email' || channel === 'WhatsApp' ? ensureSignature(base, signature) : base,
      };
    }

    const { subjectFocus, openingLine, strategyParagraph, closingCta } = buildRequirementTailoredCopy({
      title: lead.title || '',
      rawText: lead.raw_text || '',
      services: lead.services_needed || [],
      country: lead.country || 'GLOBAL',
      auditData: lead.audit_data || null,
      angle,
    });

    if (channel === 'Email') {
      return {
        pitch: `Subject: ${subjectFocus}\n\nHi,\n\n${openingLine}\n\n${strategyParagraph}\n\n${closingCta}\n\n${signature}`,
      };
    }

    const shortCopy = `Hi,\n\n${openingLine} ${strategyParagraph}\n\n${closingCta}`;
    return {
      pitch: channel === 'WhatsApp' ? ensureSignature(shortCopy, signature) : shortCopy,
    };
  }

  const needsSignature = channel === 'Email' || channel === 'WhatsApp';
  const prompt = `Write a short, ultra-natural, non-spammy ${isFollowup ? `Follow-Up #${step}` : 'First Outreach'} message tailored specifically to this client's requirement.
Channel: ${channel}
Service Angle: ${angle}
Lead Title: ${lead.title}
Requirement Details: ${lead.ai_summary || lead.raw_text?.slice(0, 800)}
Country: ${region}
${lead.audit_data?.findings?.length ? `Website Audit Findings: ${lead.audit_data.findings.join('; ')}` : ''}

Rules:
- Adapt 100% to what the client specifically asked for (e.g. law firm SEO vs Shopify store vs Meta Ads vs SaaS).
- Keep it concise (under 110 words for Email, under 55 words for DM/WhatsApp).
- ${channel === 'Email' ? 'Start with a crisp "Subject: ..." line.' : 'No Subject line needed.'}
- ${needsSignature ? `End with this exact sign-off:\n${signature}` : 'End with a soft, zero-pressure CTA.'}
Return JSON: { "pitch": "..." }`;

  try {
    const res = await runLlmJson(prompt, settings);
    if (res?.pitch) {
      return { pitch: needsSignature ? ensureSignature(res.pitch, signature) : res.pitch };
    }
  } catch (err) {
    console.warn('[AI] Custom pitch fallback:', err.message);
  }
  const fallback = isFollowup
    ? fallbackFollowups[Math.min(3, step)] || fallbackFollowups[2]
    : lead.ai_pitch_email || fallbackFollowups[1];
  return {
    pitch: needsSignature ? ensureSignature(fallback, signature) : fallback,
  };
}
