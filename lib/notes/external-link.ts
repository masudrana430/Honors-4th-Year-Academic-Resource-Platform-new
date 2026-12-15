/**
 * External PDF links are stored in the existing File record. The reserved
 * driveFileId prefix distinguishes them from files actually owned by our Drive.
 * This avoids a production schema migration while keeping the original URL in
 * driveShareUrl for display and search.
 */
export const EXTERNAL_PDF_LINK_PREFIX = 'external-pdf-link:';

export function isExternalPdfLink(driveFileId: string | null | undefined): boolean {
  return typeof driveFileId === 'string' && driveFileId.startsWith(EXTERNAL_PDF_LINK_PREFIX);
}

export function parseExternalPdfLink(rawValue: string): {
  url: string;
  fileName: string;
  providerLabel: string;
} {
  const raw = rawValue.trim();
  if (!raw || raw.length > 2048) {
    throw new Error('Enter a valid PDF or Google Drive link (maximum 2,048 characters).');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Enter a complete URL beginning with https://.');
  }

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !url.hostname
  ) {
    throw new Error('Only secure HTTPS links without embedded credentials are accepted.');
  }

  const hostname = url.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) ||
    hostname.includes(':')
  ) {
    throw new Error('This host cannot be used as a public PDF link.');
  }

  const isGoogleDriveHost = hostname === 'drive.google.com' || hostname === 'drive.usercontent.google.com';
  const pathFileId = url.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]{10,200})(?:\/|$)/)?.[1];
  const queryFileId = (url.pathname === '/open' || url.pathname === '/uc' || (hostname === 'drive.usercontent.google.com' && url.pathname === '/download'))
    ? url.searchParams.get('id')
    : null;
  const driveFileId = pathFileId || queryFileId || '';
  const isDriveFileLink = isGoogleDriveHost && /^[a-zA-Z0-9_-]{10,200}$/.test(driveFileId);

  let decodedPath = url.pathname;
  try {
    decodedPath = decodeURIComponent(url.pathname);
  } catch {
    throw new Error('The PDF link contains an invalid URL encoding.');
  }
  const isDirectPdfLink = decodedPath.toLowerCase().endsWith('.pdf');

  if (!isDriveFileLink && !isDirectPdfLink) {
    throw new Error('Use a Google Drive file-sharing link or a direct HTTPS link ending in .pdf.');
  }

  url.hash = '';
  const lastPathPart = decodedPath.split('/').filter(Boolean).pop() || '';
  const cleanedName = lastPathPart
    .replace(/[\\/\u0000-\u001f]/g, '_')
    .trim()
    .slice(0, 180);
  const fileName = isDriveFileLink
    ? 'Google Drive PDF'
    : cleanedName || 'Linked PDF';

  return {
    url: url.toString(),
    fileName,
    providerLabel: isDriveFileLink ? 'Google Drive link' : 'External PDF link',
  };
}


const AI_CHAT_PROVIDERS: Array<{ hosts: string[]; label: string }> = [
  { hosts: ['chatgpt.com', 'chat.openai.com'], label: 'ChatGPT' },
  { hosts: ['gemini.google.com', 'share.gemini.google', 'g.co'], label: 'Gemini' },
  { hosts: ['claude.ai'], label: 'Claude' },
  { hosts: ['perplexity.ai'], label: 'Perplexity' },
  { hosts: ['copilot.microsoft.com'], label: 'Microsoft Copilot' },
  { hosts: ['poe.com'], label: 'Poe' },
];

export function parseExternalNoteLink(rawValue: string): {
  url: string;
  fileName: string;
  providerLabel: string;
} {
  try {
    return parseExternalPdfLink(rawValue);
  } catch {
    // Fall through and check supported public AI conversation-sharing hosts.
  }

  const raw = rawValue.trim();
  if (!raw || raw.length > 2048) throw new Error('Enter a valid PDF or public AI chat-sharing link (maximum 2,048 characters).');

  let url: URL;
  try { url = new URL(raw); } catch {
    throw new Error('Enter a complete URL beginning with https://.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname) {
    throw new Error('Only secure HTTPS links without embedded credentials are accepted.');
  }

  const hostname = url.hostname.toLowerCase();
  const provider = AI_CHAT_PROVIDERS.find(({ hosts }) =>
    hosts.some((host) => hostname === host || hostname.endsWith('.' + host))
  );
  if (!provider) {
    throw new Error('Use a direct PDF, Google Drive file link, or a public shared chat link from ChatGPT, Gemini, Claude, Perplexity, Copilot or Poe.');
  }

  url.hash = '';
  return {
    url: url.toString(),
    fileName: provider.label + ' conversation',
    providerLabel: 'AI chat link · ' + provider.label,
  };
}
