const { db, getSetting } = require('../db');

const CATEGORIES = [
  'Hackathons',
  'Competitions',
  'Internships',
  'Scholarships',
  'Research opportunities',
  'Innovation challenges',
  'Funding opportunities',
  'Workshops',
  'Entrepreneurship programmes',
  'Government and institutional schemes'
];

function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/https?:\/\//g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildFingerprint(title, organizer, officialUrl = '') {
  const normTitle = normalizeText(title);
  const normOrg = normalizeText(organizer);
  if (normTitle && normOrg) return `${normTitle}|${normOrg}`;
  if (normTitle) return normTitle;
  return normalizeText(officialUrl);
}

function findDuplicateOpportunity(title, organizer, officialUrl = '') {
  const fp = buildFingerprint(title, organizer, officialUrl);
  const cleanUrl = (officialUrl || '').trim().toLowerCase().replace(/\/+$/, '');
  const all = db.prepare('SELECT id, title, organizer, official_url, dedup_fingerprint, source, status FROM opportunities').all();

  for (const row of all) {
    if (fp && row.dedup_fingerprint && row.dedup_fingerprint === fp) {
      return row;
    }
    if (cleanUrl && row.official_url) {
      const existingUrl = row.official_url.trim().toLowerCase().replace(/\/+$/, '');
      if (existingUrl && existingUrl === cleanUrl) {
        return row;
      }
    }
    // Fuzzy title overlap check
    const a = normalizeText(title);
    const b = normalizeText(row.title);
    if (a && b && (a === b || (a.length > 15 && b.includes(a)) || (b.length > 15 && a.includes(b)))) {
      return row;
    }
  }
  return null;
}

function detectCategory(text) {
  const lower = text.toLowerCase();
  if (/hackathon|ideathon|codeathon|buildathon|sprint/.test(lower)) return 'Hackathons';
  if (/internship|intern\b|summer trainee|apprenticeship/.test(lower)) return 'Internships';
  if (/scholarship|fellowship|stipend|tuition grant/.test(lower)) return 'Scholarships';
  if (/funding|seed grant|nidhi|prayas|venture|angel|equity-free|grant-in-aid/.test(lower)) return 'Funding opportunities';
  if (/research|paper|conference|ieee|symposium|r&d|journal/.test(lower)) return 'Research opportunities';
  if (/innovation challenge|grand challenge|problem statement|design challenge/.test(lower)) return 'Innovation challenges';
  if (/workshop|bootcamp|seminar|hands-on|training program/.test(lower)) return 'Workshops';
  if (/entrepreneur|startup|founder|incubation|accelerator|e-cell|pitch/.test(lower)) return 'Entrepreneurship programmes';
  if (/ministry|aicte|dst|msme|mic\b|govt|government|scheme|niti aayog/.test(lower)) return 'Government and institutional schemes';
  return 'Competitions';
}

function extractIsoDate(snippet) {
  if (!snippet) return '';
  const iso = snippet.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];

  const months = {
    jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
    apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
    aug: '08', august: '08', sep: '09', sept: '09', september: '09',
    oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12'
  };

  const dmy = snippet.match(/\b(\d{1,2})\s+(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)[,\s]+(20\d{2})\b/i);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const mon = months[dmy[2].toLowerCase()];
    return `${dmy[3]}-${mon}-${day}`;
  }

  const mdy = snippet.match(/\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+(\d{1,2})[,\s]+(20\d{2})\b/i);
  if (mdy) {
    const day = mdy[2].padStart(2, '0');
    const mon = months[mdy[1].toLowerCase()];
    return `${mdy[3]}-${mon}-${day}`;
  }

  return '';
}

function deterministicExtract({ subject = '', text = '', sender = '', sourceUrl = '' }) {
  const fullText = `${subject}\n${text}`.trim();
  const lines = fullText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  const pickLine = (regex) => {
    for (const line of lines) {
      const m = line.match(regex);
      if (m && m[1]) return m[1].trim();
    }
    return '';
  };

  const urls = fullText.match(/https?:\/\/[^\s"'<>)]+/gi) || [];
  const nonLinkedInUrl = urls.find(u => !u.toLowerCase().includes('linkedin.com')) || '';
  const officialUrl = pickLine(/(?:registration\s*link|apply\s*(?:at|here|link)|official\s*(?:url|link|website)|register)\s*[:\-]\s*(https?:\/\/\S+)/i)
    || nonLinkedInUrl
    || sourceUrl
    || '';

  const emailMatch = fullText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const title = subject
    ? subject.replace(/^(re|fwd):\s*/i, '').replace(/\[.*?\]\s*/g, '').trim()
    : (pickLine(/(?:title|opportunity|event|hackathon|program)\s*[:\-]\s*(.+)/i) || lines[0] || 'Untitled Opportunity').slice(0, 140);

  const organizer = pickLine(/(?:organizer|hosted\s*by|organized\s*by|conducted\s*by|by)\s*[:\-]\s*(.+)/i)
    || (sender ? sender.replace(/<.*?>/, '').replace(/"/g, '').trim() : '')
    || 'External Organizer';

  const deadlineLine = pickLine(/(?:registration\s*deadline|last\s*date|deadline|apply\s*before|closes\s*on)\s*[:\-]\s*(.+)/i);
  const eventDateLine = pickLine(/(?:event\s*date|competition\s*date|hackathon\s*date|dates?)\s*[:\-]\s*(.+)/i);
  const eligibility = pickLine(/(?:eligibility|who\s*can\s*apply|open\s*to)\s*[:\-]\s*(.+)/i)
    || 'B.Tech / M.Tech / MBA students';
  const benefits = pickLine(/(?:prize|prizes|benefits|awards?|grant|stipend)\s*[:\-]\s*(.+)/i)
    || 'Prizes, Certificates & Recognition';
  const requirements = pickLine(/(?:requirements?|team\s*size|participation)\s*[:\-]\s*(.+)/i)
    || 'Refer to official guidelines';

  const deadlineIso = extractIsoDate(deadlineLine || fullText);
  const eventIso = extractIsoDate(eventDateLine) || deadlineIso;

  return {
    title,
    organizer,
    category: detectCategory(fullText),
    description: lines.slice(0, 6).join(' ').slice(0, 600),
    eligibility,
    registration_deadline: deadlineIso,
    event_date: eventIso,
    participation_requirements: requirements,
    benefits,
    official_url: officialUrl,
    contact_info: emailMatch ? emailMatch[0] : '',
    extraction_engine: 'local-structured-parser'
  };
}

async function extractWithGemini(apiKey, payload) {
  const prompt = `Extract structured opportunity details for a college Innovation Council (IIC - MLRITM).
Return ONLY valid JSON with these exact keys:
title, organizer, category (must be one of: ${CATEGORIES.join(', ')}), description, eligibility, registration_deadline (YYYY-MM-DD or empty), event_date (YYYY-MM-DD or empty), participation_requirements, benefits, official_url, contact_info.

Source Subject: ${payload.subject || ''}
Sender: ${payload.sender || ''}
Source URL: ${payload.sourceUrl || ''}
Content:
${(payload.text || '').slice(0, 6000)}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' }
    })
  });
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const parsed = JSON.parse(raw);
  return { ...parsed, extraction_engine: 'gemini-api' };
}

async function extractWithOpenAI(apiKey, payload) {
  const prompt = `Extract structured opportunity details for IIC - MLRITM. Return ONLY valid JSON with keys: title, organizer, category (one of: ${CATEGORIES.join(', ')}), description, eligibility, registration_deadline (YYYY-MM-DD or empty), event_date (YYYY-MM-DD or empty), participation_requirements, benefits, official_url, contact_info.\n\nSubject: ${payload.subject || ''}\nSender: ${payload.sender || ''}\nURL: ${payload.sourceUrl || ''}\nText:\n${(payload.text || '').slice(0, 6000)}`;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
  const data = await res.json();
  const parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}');
  return { ...parsed, extraction_engine: 'openai-api' };
}

async function extractOpportunity(payload) {
  const fallback = deterministicExtract(payload);
  const geminiKey = getSetting('gemini_api_key', process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = getSetting('openai_api_key', process.env.OPENAI_API_KEY || '').trim();

  try {
    if (geminiKey) {
      const ai = await extractWithGemini(geminiKey, payload);
      return { ...fallback, ...ai, category: CATEGORIES.includes(ai.category) ? ai.category : fallback.category };
    }
    if (openaiKey) {
      const ai = await extractWithOpenAI(openaiKey, payload);
      return { ...fallback, ...ai, category: CATEGORIES.includes(ai.category) ? ai.category : fallback.category };
    }
  } catch (err) {
    console.warn('[AI Extractor] Falling back to local parser:', err.message);
  }
  return fallback;
}

module.exports = {
  CATEGORIES,
  buildFingerprint,
  findDuplicateOpportunity,
  extractOpportunity
};
