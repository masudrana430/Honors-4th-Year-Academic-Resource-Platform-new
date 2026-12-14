import { NextRequest, NextResponse } from 'next/server';
import { Readable } from 'node:stream';
import { drive_v3 } from 'googleapis';
import { prisma } from '@/lib/prisma/client';
import { ensureDriveFolderHierarchy, getGoogleDriveClient } from '@/lib/google-drive/driveClient';
import { requireContributionPassword } from '@/lib/contribution-auth';
import { EXTERNAL_PDF_LINK_PREFIX, isExternalPdfLink, parseExternalPdfLink } from '@/lib/notes/external-link';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, 'PDF' | 'JPG' | 'PNG' | 'WEBP'> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
  'image/webp': 'WEBP',
};

function hasValidFileSignature(bytes: Buffer, mimeType: string): boolean {
  if (mimeType === 'application/pdf') return bytes.subarray(0, 5).toString() === '%PDF-';
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mimeType === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mimeType === 'image/webp') return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  return false;
}

export async function GET(_request: NextRequest) {
  try {
    const subjects = await prisma.subject.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        chapters: {
          orderBy: { chapterNumber: 'asc' },
          select: {
            id: true,
            title: true,
            chapterNumber: true,
            topics: {
              orderBy: { topicNumber: 'asc' },
              select: { id: true, title: true, topicNumber: true },
            },
          },
        },
      },
    });
    return NextResponse.json({ subjects });
  } catch (error) {
    console.error('Admin note taxonomy error:', error);
    return NextResponse.json({ error: 'Could not load subjects and topics.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;

  let uploadedDriveFileId: string | undefined;

  try {
    const formData = await request.formData();
    const subjectId = String(formData.get('subjectId') || '');
    const chapterId = String(formData.get('chapterId') || '');
    const topicId = String(formData.get('topicId') || '');
    const title = String(formData.get('title') || '').trim();
    const summary = String(formData.get('summary') || '').trim();
    const author = String(formData.get('author') || '').trim();
    const file = formData.get('file');

    if (!subjectId || !chapterId || !topicId || !title) {
      return NextResponse.json({ error: 'Subject, chapter, topic and note title are required.' }, { status: 400 });
    }
    if (title.length > 180 || summary.length > 2000 || author.length > 120) {
      return NextResponse.json({ error: 'Title, description or author exceeds the allowed length.' }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Choose a PDF, JPG, PNG or WEBP file.' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: 'File must be between 1 byte and 25 MB.' }, { status: 400 });
    }
    const fileType = ALLOWED_TYPES[file.type];
    if (!fileType) {
      return NextResponse.json({ error: 'Only PDF, JPG, PNG and WEBP files are supported.' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    if (!hasValidFileSignature(bytes, file.type)) {
      return NextResponse.json({ error: 'The file content does not match its selected PDF or image type.' }, { status: 400 });
    }

    const topic = await prisma.topic.findFirst({
      where: { id: topicId, chapterId, subjectId },
      include: { chapter: { include: { subject: true } } },
    });
    if (!topic) {
      return NextResponse.json({ error: 'The selected topic does not belong to the selected chapter and subject.' }, { status: 400 });
    }

    const folderId = await ensureDriveFolderHierarchy([
      `Subject_${topic.chapter.subject.code || topic.chapter.subject.slug}`,
      `Chapter_${String(topic.chapter.chapterNumber).padStart(2, '0')}`,
      `Topic_${String(topic.topicNumber).padStart(2, '0')}`,
    ]);

    const drive = getGoogleDriveClient();
    const driveResponse: { data: drive_v3.Schema$File } = await drive.files.create({
      requestBody: {
        name: file.name.split(String.fromCharCode(92)).join('_').replaceAll('/', '_'),
        mimeType: file.type,
        parents: [folderId],
      },
      media: { mimeType: file.type, body: Readable.from(bytes) },
      fields: 'id, webViewLink, size',
      supportsAllDrives: true,
    });

    uploadedDriveFileId = driveResponse.data.id || undefined;
    if (!uploadedDriveFileId) throw new Error('Google Drive did not return a file ID.');

    await drive.permissions.create({
      fileId: uploadedDriveFileId,
      requestBody: { type: 'anyone', role: 'reader' },
      fields: 'id',
      supportsAllDrives: true,
    });

    const driveShareUrl = driveResponse.data.webViewLink ||
      `https://drive.google.com/file/d/${uploadedDriveFileId}/view`;
    const driveFolderPath = [
      'Google Drive/Honors_4th_Year',
      `Subject_${topic.chapter.subject.code || topic.chapter.subject.slug}`,
      `Chapter_${String(topic.chapter.chapterNumber).padStart(2, '0')}`,
      `Topic_${String(topic.topicNumber).padStart(2, '0')}`,
    ].join('/');

    const saved = await prisma.$transaction(async (tx) => {
      const note = await tx.studyNote.create({
        data: {
          subjectId,
          chapterId,
          topicId,
          title,
          summary,
          author: author || null,
        },
      });
      const savedFile = await tx.file.create({
        data: {
          subjectId,
          chapterId,
          topicId,
          studyNoteId: note.id,
          fileName: file.name,
          fileType,
          mimeType: file.type,
          driveFileId: uploadedDriveFileId!,
          driveShareUrl,
          driveFolderPath,
          fileSize: file.size,
        },
      });
      return { note, file: savedFile };
    });

    return NextResponse.json({
      message: 'Study note uploaded and linked to the selected topic.',
      note: { id: saved.note.id, title: saved.note.title },
      file: { id: saved.file.id, fileName: saved.file.fileName, driveShareUrl: saved.file.driveShareUrl },
    }, { status: 201 });
  } catch (error) {
    if (uploadedDriveFileId) {
      try {
        await getGoogleDriveClient().files.delete({ fileId: uploadedDriveFileId, supportsAllDrives: true });
      } catch (cleanupError) {
        console.error('Could not clean up an unlinked Drive upload:', cleanupError);
      }
    }
    console.error('Admin topic note upload error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Upload failed. Check server logs and Google Drive configuration.',
    }, { status: 500 });
  }
}



export async function PATCH(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;

  let uploadedDriveFileId: string | undefined;

  try {
    const formData = await request.formData();
    const noteId = String(formData.get('noteId') || '').trim();
    const title = String(formData.get('title') || '').trim();
    const summary = String(formData.get('summary') || '').trim();
    const author = String(formData.get('author') || '').trim();
    const replacementFile = formData.get('file');
    const replacementUrl = String(formData.get('pdfUrl') || '').trim();

    if (!noteId || title.length < 3 || title.length > 180) {
      return NextResponse.json({ error: 'A valid note ID and a title between 3 and 180 characters are required.' }, { status: 400 });
    }
    if (summary.length > 2000 || author.length > 120) {
      return NextResponse.json({ error: 'Description or author exceeds the allowed length.' }, { status: 400 });
    }

    const note = await prisma.studyNote.findUnique({
      where: { id: noteId },
      include: {
        topic: true,
        chapter: { include: { subject: true } },
        files: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!note) return NextResponse.json({ error: 'Note not found.' }, { status: 404 });

    let newFileData: {
      fileName: string;
      fileType: 'PDF' | 'JPG' | 'PNG' | 'WEBP';
      mimeType: string;
      fileSize: number;
      driveShareUrl: string;
      driveFolderPath: string;
      driveFileId: string;
    } | null = null;

    if (replacementFile instanceof File && replacementFile.size > 0 && replacementUrl && replacementUrl !== note.files[0]?.driveShareUrl) {
      return NextResponse.json({ error: 'Choose either a replacement file or a replacement PDF link, not both.' }, { status: 400 });
    }

    if (!(replacementFile instanceof File && replacementFile.size > 0) && replacementUrl && replacementUrl !== note.files[0]?.driveShareUrl) {
      let linked: ReturnType<typeof parseExternalPdfLink>;
      try { linked = parseExternalPdfLink(replacementUrl); }
      catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid PDF link.' }, { status: 400 }); }
      newFileData = {
        fileName: linked.fileName,
        fileType: 'PDF',
        mimeType: 'application/pdf',
        fileSize: 0,
        driveShareUrl: linked.url,
        driveFolderPath: linked.providerLabel,
        driveFileId: EXTERNAL_PDF_LINK_PREFIX + note.id,
      };
    }

    if (replacementFile instanceof File && replacementFile.size > 0) {
      if (replacementFile.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: 'File must not exceed 25 MB.' }, { status: 400 });
      }
      const fileType = ALLOWED_TYPES[replacementFile.type];
      if (!fileType) {
        return NextResponse.json({ error: 'Only PDF, JPG, PNG and WEBP files are supported.' }, { status: 400 });
      }
      const bytes = Buffer.from(await replacementFile.arrayBuffer());
      if (!hasValidFileSignature(bytes, replacementFile.type)) {
        return NextResponse.json({ error: 'The file content does not match its selected PDF or image type.' }, { status: 400 });
      }

      const folderId = await ensureDriveFolderHierarchy([
        `Subject_${note.chapter.subject.code || note.chapter.subject.slug}`,
        `Chapter_${String(note.chapter.chapterNumber).padStart(2, '0')}`,
        `Topic_${String(note.topic.topicNumber).padStart(2, '0')}`,
      ]);
      const drive = getGoogleDriveClient();
      const driveResponse: { data: drive_v3.Schema$File } = await drive.files.create({
        requestBody: {
          name: replacementFile.name.split(String.fromCharCode(92)).join('_').replaceAll('/', '_'),
          mimeType: replacementFile.type,
          parents: [folderId],
        },
        media: { mimeType: replacementFile.type, body: Readable.from(bytes) },
        fields: 'id, webViewLink, size',
        supportsAllDrives: true,
      });

      uploadedDriveFileId = driveResponse.data.id || undefined;
      if (!uploadedDriveFileId) throw new Error('Google Drive did not return a file ID.');

      await drive.permissions.create({
        fileId: uploadedDriveFileId,
        requestBody: { type: 'anyone', role: 'reader' },
        fields: 'id',
        supportsAllDrives: true,
      });

      newFileData = {
        fileName: replacementFile.name,
        fileType,
        mimeType: replacementFile.type,
        fileSize: replacementFile.size,
        driveShareUrl: driveResponse.data.webViewLink || `https://drive.google.com/file/d/${uploadedDriveFileId}/view`,
        driveFolderPath: [
          'Google Drive/Honors_4th_Year',
          `Subject_${note.chapter.subject.code || note.chapter.subject.slug}`,
          `Chapter_${String(note.chapter.chapterNumber).padStart(2, '0')}`,
          `Topic_${String(note.topic.topicNumber).padStart(2, '0')}`,
        ].join('/'),
        driveFileId: uploadedDriveFileId,
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.studyNote.update({
        where: { id: noteId },
        data: { title, summary, author: author || null },
      });

      if (newFileData) {
        const existingFile = note.files[0];
        if (existingFile) {
          await tx.file.update({
            where: { id: existingFile.id },
            data: newFileData,
          });
        } else {
          await tx.file.create({
            data: {
              ...newFileData,
              subjectId: note.subjectId,
              chapterId: note.chapterId,
              topicId: note.topicId,
              studyNoteId: note.id,
            },
          });
        }
      }
    });

    if (newFileData && note.files[0] && !isExternalPdfLink(note.files[0].driveFileId)) {
      try {
        await getGoogleDriveClient().files.delete({
          fileId: note.files[0].driveFileId,
          supportsAllDrives: true,
        });
      } catch (cleanupError) {
        console.error('Could not delete replaced Google Drive note file:', cleanupError);
      }
    }

    return NextResponse.json({ message: 'Study note updated successfully.' });
  } catch (error) {
    if (uploadedDriveFileId) {
      try {
        await getGoogleDriveClient().files.delete({ fileId: uploadedDriveFileId, supportsAllDrives: true });
      } catch (cleanupError) {
        console.error('Could not clean up an unlinked replacement upload:', cleanupError);
      }
    }
    console.error('Study note update error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Could not update this study note.',
    }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;

  try {
    const { noteId } = await request.json();
    if (typeof noteId !== 'string' || !noteId.trim()) {
      return NextResponse.json({ error: 'A valid note ID is required.' }, { status: 400 });
    }

    const note = await prisma.studyNote.findUnique({
      where: { id: noteId },
      include: { files: true },
    });
    if (!note) return NextResponse.json({ error: 'Note not found.' }, { status: 404 });

    // Remove the note from BraKet even if the Google OAuth refresh token is invalid.
    // Drive cleanup is best-effort: an OAuth invalid_grant must not block the user's
    // requested database deletion.
    let driveCleanupFailed = false;
    for (const file of note.files) {
      if (isExternalPdfLink(file.driveFileId)) continue;
      try {
        await getGoogleDriveClient().files.delete({ fileId: file.driveFileId, supportsAllDrives: true });
      } catch (driveError) {
        driveCleanupFailed = true;
        console.error('Could not delete the Google Drive file for note:', file.id, driveError);
      }
    }

    await prisma.studyNote.delete({ where: { id: noteId } });

    return NextResponse.json({
      message: driveCleanupFailed
        ? 'The note was deleted from BraKet, but its Google Drive file could not be removed. Reconnect Google Drive to clean up the remaining file.'
        : 'Note and its uploaded files were deleted.',
      warning: driveCleanupFailed
        ? 'Google Drive authentication failed or the file could not be deleted. The note is already removed from BraKet.'
        : undefined,
    });
  } catch (error) {
    console.error('Public note deletion error:', error);
    const message = error instanceof Error ? error.message : 'Could not delete this note.';
    return NextResponse.json({
      error: message.includes('invalid_grant')
        ? 'Google Drive authorization has expired or been revoked. The note could not be deleted from BraKet; reconnect Google Drive OAuth and try again.'
        : message,
    }, { status: 500 });
  }
}
