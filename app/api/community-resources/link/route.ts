import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireContributionPassword } from '@/lib/contribution-auth';
import { parseExternalPdfLink } from '@/lib/notes/external-link';

export const runtime = 'nodejs';
const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];

export async function POST(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;
  try {
    const body = await request.json();
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const author = typeof body.author === 'string' ? body.author.trim() : '';
    const suggestionUrl = typeof body.suggestionUrl === 'string' ? body.suggestionUrl.trim() : '';
    if (suggestionUrl) { try { const parsedSuggestion = new URL(suggestionUrl); if (!['http:', 'https:'].includes(parsedSuggestion.protocol)) throw new Error(); } catch { return NextResponse.json({ error: 'Enter a valid http or https suggestion link.' }, { status: 400 }); } }
    if (title.length < 3 || title.length > 180 || !categories.includes(category) || description.length > 2000 || author.length > 120) {
      return NextResponse.json({ error: 'Check the title, category, details and author fields.' }, { status: 400 });
    }
    let parsed: ReturnType<typeof parseExternalPdfLink>;
    try { parsed = parseExternalPdfLink(typeof body.url === 'string' ? body.url : ''); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid PDF link.' }, { status: 400 }); }
    const resource = await prisma.communityResource.create({ data: {
      title, category, description, author: author || null, suggestionUrl: suggestionUrl || null,
      fileName: parsed.fileName, fileType: 'PDF', mimeType: 'application/pdf',
      driveFileId: `external-community-pdf:${Date.now()}:${Math.random().toString(36).slice(2)}`,
      driveShareUrl: parsed.url, driveFolderPath: parsed.providerLabel, fileSize: 0,
    }});
    return NextResponse.json({ message: 'Community PDF link published.', resource: { id: resource.id, title: resource.title } }, { status: 201 });
  } catch (error) {
    console.error('Community PDF link save failed:', error);
    return NextResponse.json({ error: 'Could not save this PDF link.' }, { status: 500 });
  }
}
