import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireContributionPassword } from '@/lib/contribution-auth';
import { parseExternalPdfLink } from '@/lib/notes/external-link';

export const runtime = 'nodejs';
const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];
const SOCIAL_HOSTS = [
  'facebook.com', 'fb.watch', 'instagram.com', 'youtube.com', 'youtu.be',
  'tiktok.com', 'telegram.me', 't.me', 'x.com', 'twitter.com', 'linkedin.com',
];

function parseSocialLink(raw: string): string | null {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const allowed = SOCIAL_HOSTS.some((domain) => host === domain || host.endsWith('.' + domain));
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowed) return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;
  try {
    const body = await request.json();
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const author = typeof body.author === 'string' ? body.author.trim() : '';
    let suggestionUrl = typeof body.suggestionUrl === 'string' ? body.suggestionUrl.trim() : '';
    if (suggestionUrl) {
      try {
        const parsedSuggestion = new URL(suggestionUrl);
        if (!['http:', 'https:'].includes(parsedSuggestion.protocol) || parsedSuggestion.username || parsedSuggestion.password) throw new Error();
      } catch {
        return NextResponse.json({ error: 'Enter a valid http or https suggestion link.' }, { status: 400 });
      }
    }
    if (title.length < 3 || title.length > 180 || !categories.includes(category) || description.length > 2000 || author.length > 120) {
      return NextResponse.json({ error: 'Check the title, category, details and author fields.' }, { status: 400 });
    }

    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    if (!rawUrl && !suggestionUrl) return NextResponse.json({ error: 'Add a PDF link or a suggestion/social-media link.' }, { status: 400 });

    let parsed: ReturnType<typeof parseExternalPdfLink> | null = null;
    if (rawUrl) {
      try {
        parsed = parseExternalPdfLink(rawUrl);
      } catch {
        const socialLink = parseSocialLink(rawUrl);
        if (!socialLink) {
          return NextResponse.json({ error: 'Use a Google Drive link, a direct PDF link, or a supported social-media link such as Facebook, Instagram, YouTube, TikTok, Telegram, X or LinkedIn.' }, { status: 400 });
        }
        if (suggestionUrl && suggestionUrl !== socialLink) {
          return NextResponse.json({ error: 'Please use only one social-media link per submission.' }, { status: 400 });
        }
        suggestionUrl = socialLink;
      }
    }

    const resource = await prisma.communityResource.create({ data: {
      title, category, description, author: author || null, suggestionUrl: suggestionUrl || null,
      fileName: parsed?.fileName ?? null, fileType: 'PDF', mimeType: parsed ? 'application/pdf' : null,
      driveFileId: parsed ? `external-community-pdf:${Date.now()}:${Math.random().toString(36).slice(2)}` : null,
      driveShareUrl: parsed?.url ?? null, driveFolderPath: parsed?.providerLabel ?? 'Social media suggestion', fileSize: 0,
    }});
    return NextResponse.json({ message: parsed ? 'Community PDF link published.' : 'Community suggestion link published.', resource: { id: resource.id, title: resource.title } }, { status: 201 });
  } catch (error) {
    console.error('Community link save failed:', error);
    return NextResponse.json({ error: 'Could not save this community link.' }, { status: 500 });
  }
}
