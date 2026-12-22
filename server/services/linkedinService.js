const { extractOpportunity } = require('./aiExtractor');

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractMetaTag(html, prop) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
  const m = html.match(re);
  if (m) return decodeHtmlEntities(m[1]);
  const reRev = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
  const m2 = html.match(reRev);
  return m2 ? decodeHtmlEntities(m2[1]) : '';
}

async function fetchPublicLinkedInMetadata(linkedinUrl) {
  if (!linkedinUrl) return { accessible: false, reason: 'No URL provided' };
  let parsedUrl;
  try {
    parsedUrl = new URL(linkedinUrl);
  } catch {
    return { accessible: false, reason: 'Invalid URL format' };
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return { accessible: false, reason: 'URL must start with http:// or https://' };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(parsedUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; IIC-MLRITM-Portal/1.0)',
        'Accept': 'text/html'
      }
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        accessible: false,
        statusCode: res.status,
        reason: `LinkedIn returned HTTP ${res.status}. Please paste the post text or upload a screenshot below.`
      };
    }

    const html = await res.text();
    const isAuthGate = /authwall|sign in to view|join linkedin/i.test(html) && !/og:description/i.test(html);
    if (isAuthGate) {
      return {
        accessible: false,
        reason: 'LinkedIn post requires sign-in to view. Do not bypass login — please paste the post text or upload a screenshot.'
      };
    }

    const ogTitle = extractMetaTag(html, 'og:title');
    const ogDesc = extractMetaTag(html, 'og:description') || extractMetaTag(html, 'description');
    if (!ogTitle && !ogDesc) {
      return {
        accessible: false,
        reason: 'No public metadata found on this LinkedIn page. Please paste the post text or upload a screenshot.'
      };
    }

    return {
      accessible: true,
      ogTitle,
      ogDesc
    };
  } catch (err) {
    return {
      accessible: false,
      reason: `Could not retrieve public LinkedIn page (${err.message}). Paste post text or upload a screenshot instead.`
    };
  }
}

async function parseLinkedInOpportunity({ linkedinUrl = '', manualTitle = '', manualOrganizer = '', manualRegistrationLink = '', pastedText = '' }) {
  let publicMeta = { accessible: false, reason: '' };
  let combinedText = pastedText.trim();

  if (linkedinUrl && !combinedText) {
    publicMeta = await fetchPublicLinkedInMetadata(linkedinUrl);
    if (publicMeta.accessible) {
      combinedText = `${publicMeta.ogTitle}\n${publicMeta.ogDesc}`.trim();
    }
  } else if (linkedinUrl) {
    // Still check public metadata cleanly if text was provided, or skip extra fetch
    publicMeta = { accessible: true, reason: 'Using administrator-provided post text' };
  }

  const extracted = await extractOpportunity({
    subject: manualTitle || publicMeta.ogTitle || '',
    text: combinedText || `${manualTitle} ${manualOrganizer} ${manualRegistrationLink}`,
    sender: manualOrganizer,
    sourceUrl: manualRegistrationLink || linkedinUrl
  });

  if (manualTitle) extracted.title = manualTitle;
  if (manualOrganizer) extracted.organizer = manualOrganizer;
  if (manualRegistrationLink) extracted.official_url = manualRegistrationLink;

  return {
    publicMeta,
    extracted
  };
}

module.exports = {
  fetchPublicLinkedInMetadata,
  parseLinkedInOpportunity
};
