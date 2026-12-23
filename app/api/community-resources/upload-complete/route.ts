import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { getGoogleDriveClient, ensureDriveFolderHierarchy } from '@/lib/google-drive/driveClient';
import { requireContributionPassword } from '@/lib/contribution-auth';

export const runtime = 'nodejs';
const MAX_FILE_SIZE = 25 * 1024 * 1024;
const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];

export async function POST(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;
  let uploadedFileId = '';
  try {
    const body = await request.json();
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const author = typeof body.author === 'string' ? body.author.trim() : '';
    const suggestionUrl = typeof body.suggestionUrl === 'string' ? body.suggestionUrl.trim() : '';
    if (suggestionUrl) { try { const parsedSuggestion = new URL(suggestionUrl); if (!['http:', 'https:'].includes(parsedSuggestion.protocol)) throw new Error(); } catch { return NextResponse.json({ error: 'Enter a valid http or https suggestion link.' }, { status: 400 }); } }
    const fileId = typeof body.fileId === 'string' ? body.fileId.trim() : '';
    if (title.length < 3 || title.length > 180 || !categories.includes(category) || description.length > 2000 || author.length > 120 || !/^[a-zA-Z0-9_-]{10,200}$/.test(fileId)) {
      return NextResponse.json({ error: 'Check the title, category, details and uploaded PDF.' }, { status: 400 });
    }
    const folderId = await ensureDriveFolderHierarchy(['Community_Resources']);
    const drive = getGoogleDriveClient();
    const result = await drive.files.get({ fileId, fields: 'id,name,mimeType,size,parents,webViewLink,trashed', supportsAllDrives: true });
    const file = result.data;
    const size = Number(file.size);
    if (!file.id || file.trashed || !file.parents?.includes(folderId) || file.mimeType !== 'application/pdf' || !Number.isSafeInteger(size) || size <= 0 || size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'The uploaded PDF could not be verified in the community resources folder.' }, { status: 400 });
    }
    uploadedFileId = fileId;
    await drive.permissions.create({ fileId, requestBody: { type: 'anyone', role: 'reader' }, fields: 'id', supportsAllDrives: true });
    const resource = await prisma.communityResource.create({ data: {
      title, category, description, author: author || null, suggestionUrl: suggestionUrl || null,
      fileName: file.name || 'Community resource.pdf', fileType: 'PDF', mimeType: 'application/pdf',
      driveFileId: fileId, driveShareUrl: file.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
      driveFolderPath: 'Google Drive/BraKet/Community_Resources', fileSize: size,
    }});
    return NextResponse.json({ message: 'Community resource published.', resource: { id: resource.id, title: resource.title } }, { status: 201 });
  } catch (error) {
    if (uploadedFileId) {
      try { await getGoogleDriveClient().files.delete({ fileId: uploadedFileId, supportsAllDrives: true }); } catch (cleanupError) { console.error('Community upload cleanup failed:', cleanupError); }
    }
    console.error('Community resource save failed:', error);
    return NextResponse.json({ error: 'Could not save the uploaded community resource.' }, { status: 500 });
  }
}
