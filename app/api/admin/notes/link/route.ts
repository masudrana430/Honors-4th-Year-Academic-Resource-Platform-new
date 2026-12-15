import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/client';
import { requireContributionPassword } from '@/lib/contribution-auth';
import { EXTERNAL_PDF_LINK_PREFIX, parseExternalNoteLink } from '@/lib/notes/external-link';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const authError = requireContributionPassword(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const subjectId = typeof body.subjectId === 'string' ? body.subjectId.trim() : '';
    const chapterId = typeof body.chapterId === 'string' ? body.chapterId.trim() : '';
    const topicId = typeof body.topicId === 'string' ? body.topicId.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
    const author = typeof body.author === 'string' ? body.author.trim() : '';
    const rawUrl = typeof body.url === 'string' ? body.url : '';

    if (!subjectId || !chapterId || !topicId) {
      return NextResponse.json({ error: 'Subject, chapter and topic are required.' }, { status: 400 });
    }
    if (title.length < 3 || title.length > 180 || summary.length > 2000 || author.length > 120) {
      return NextResponse.json({ error: 'Title, description or author exceeds the allowed length.' }, { status: 400 });
    }

    let linkedPdf: ReturnType<typeof parseExternalNoteLink>;
    try {
      linkedPdf = parseExternalNoteLink(rawUrl);
    } catch (error) {
      return NextResponse.json({
        error: error instanceof Error ? error.message : 'Enter a valid resource link.',
      }, { status: 400 });
    }

    const topic = await prisma.topic.findFirst({
      where: { id: topicId, chapterId, subjectId },
      select: { id: true, chapterId: true, subjectId: true },
    });
    if (!topic) {
      return NextResponse.json({
        error: 'The selected topic does not belong to the selected chapter and subject.',
      }, { status: 400 });
    }

    const saved = await prisma.$transaction(async (tx) => {
      const note = await tx.studyNote.create({
        data: { subjectId, chapterId, topicId, title, summary, author: author || null },
      });
      const file = await tx.file.create({
        data: {
          subjectId,
          chapterId,
          topicId,
          studyNoteId: note.id,
          fileName: linkedPdf.fileName,
          fileType: 'PDF',
          mimeType: 'application/pdf',
          driveFileId: `${EXTERNAL_PDF_LINK_PREFIX}${note.id}`,
          driveShareUrl: linkedPdf.url,
          driveFolderPath: linkedPdf.providerLabel,
          fileSize: 0,
        },
      });
      return { note, file };
    });

    return NextResponse.json({
      message: 'Resource link saved and linked to the selected topic.',
      note: { id: saved.note.id, title: saved.note.title },
      file: { id: saved.file.id, fileName: saved.file.fileName, driveShareUrl: saved.file.driveShareUrl },
    }, { status: 201 });
  } catch (error) {
    console.error('External PDF link save error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Could not save this PDF link.',
    }, { status: 500 });
  }
}
