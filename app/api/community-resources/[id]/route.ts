import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { getGoogleDriveClient } from '@/lib/google-drive/driveClient';
import { requireContributionPassword } from '@/lib/contribution-auth';
import { parseExternalPdfLink } from '@/lib/notes/external-link';

export const runtime = 'nodejs';
const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];
const isExternal = (id: string | null) => !id || id.startsWith('external-community-pdf:');

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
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
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    if (title.length < 3 || title.length > 180 || !categories.includes(category) || description.length > 2000 || author.length > 120) {
      return NextResponse.json({ error: 'Check the title, category, description and author fields.' }, { status: 400 });
    }
    const existing = await prisma.communityResource.findUnique({ where: { id: params.id } });
    if (!existing) return NextResponse.json({ error: 'Community resource not found.' }, { status: 404 });

    let linkData: { url: string; fileName: string; providerLabel: string } | null = null;
    if (rawUrl && rawUrl !== existing.driveShareUrl) {
      try { linkData = parseExternalPdfLink(rawUrl); }
      catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid PDF link.' }, { status: 400 }); }
    }

    const updated = await prisma.communityResource.update({
      where: { id: params.id },
      data: {
        title, category, description, author: author || null, suggestionUrl: suggestionUrl || null,
        ...(linkData ? {
          fileName: linkData.fileName,
          mimeType: 'application/pdf',
          driveFileId: `external-community-pdf:${Date.now()}:${Math.random().toString(36).slice(2)}`,
          driveShareUrl: linkData.url,
          driveFolderPath: linkData.providerLabel,
          fileSize: 0,
        } : {}),
      },
    });

    if (linkData && existing.driveFileId && !isExternal(existing.driveFileId)) {
      try { await getGoogleDriveClient().files.delete({ fileId: existing.driveFileId, supportsAllDrives: true }); }
      catch (error) { console.error('Could not remove replaced community PDF from Drive:', error); }
    }
    return NextResponse.json({ message: 'Community resource updated.', resource: { id: updated.id, title: updated.title } });
  } catch (error) {
    console.error('Community resource update failed:', error);
    return NextResponse.json({ error: 'Could not update this community resource.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;
  try {
    const resource = await prisma.communityResource.findUnique({ where: { id: params.id } });
    if (!resource) return NextResponse.json({ error: 'Community resource not found.' }, { status: 404 });

    // Database-only deletion: remove the resource record without contacting Google Drive.
    // The PDF remains in Drive, regardless of whether it was uploaded to BraKet or externally linked.
    await prisma.communityResource.delete({ where: { id: params.id } });
    return NextResponse.json({
      message: 'Community resource deleted from the BraKet database. The Google Drive file was not changed.',
      deletedResourceId: params.id,
    });
  } catch (error) {
    console.error('Community resource deletion failed:', error);
    return NextResponse.json({ error: 'Could not delete this community resource.' }, { status: 500 });
  }
}
