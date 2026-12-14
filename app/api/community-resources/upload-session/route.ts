import { NextRequest, NextResponse } from 'next/server';
import { getGoogleDriveAccessToken, ensureDriveFolderHierarchy } from '@/lib/google-drive/driveClient';
import { requireContributionPassword } from '@/lib/contribution-auth';

export const runtime = 'nodejs';
const MAX_FILE_SIZE = 25 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;
  try {
    const body = await request.json();
    const fileName = typeof body.fileName === 'string' ? body.fileName.replace(/[\\/\u0000-\u001f]/g, '_').trim().slice(0, 180) : '';
    const size = Number(body.fileSize);
    const signature = Array.isArray(body.signature) ? Buffer.from(body.signature) : Buffer.alloc(0);
    if (!fileName || body.mimeType !== 'application/pdf' || !Number.isSafeInteger(size) || size <= 0 || size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'Choose a PDF file no larger than 25 MB.' }, { status: 400 });
    }
    if (signature.subarray(0, 5).toString() !== '%PDF-') {
      return NextResponse.json({ error: 'The selected file does not have a valid PDF signature.' }, { status: 400 });
    }
    const folderId = await ensureDriveFolderHierarchy(['Community_Resources']);
    const token = await getGoogleDriveAccessToken();
    const endpoint = new URL('https://www.googleapis.com/upload/drive/v3/files');
    endpoint.searchParams.set('uploadType', 'resumable');
    endpoint.searchParams.set('supportsAllDrives', 'true');
    endpoint.searchParams.set('fields', 'id,name,mimeType,size,webViewLink,parents');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/pdf', 'X-Upload-Content-Length': String(size) },
      body: JSON.stringify({ name: fileName, mimeType: 'application/pdf', parents: [folderId] }),
      cache: 'no-store',
    });
    if (!response.ok) {
      console.error('Community PDF upload session failed:', response.status, (await response.text()).slice(0, 1000));
      return NextResponse.json({ error: 'Google Drive could not start this upload.' }, { status: 502 });
    }
    const uploadUrl = response.headers.get('location');
    if (!uploadUrl || !uploadUrl.startsWith('https://www.googleapis.com/upload/drive/v3/files?')) {
      return NextResponse.json({ error: 'Google Drive returned an invalid upload session.' }, { status: 502 });
    }
    return NextResponse.json({ uploadUrl });
  } catch (error) {
    console.error('Community upload session error:', error);
    return NextResponse.json({ error: 'Could not start the PDF upload.' }, { status: 500 });
  }
}
