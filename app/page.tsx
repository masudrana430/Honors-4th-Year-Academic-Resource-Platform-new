import { MathTitle } from '@/components/ui/MathTitle';
import Link from 'next/link';
import { prisma } from '@/lib/prisma/client';
import { BookOpen, Video, FileText, ArrowRight, Search, Sparkles } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [subjects, popularVideos, recentFiles, communityResources] = await Promise.all([
    prisma.subject.findMany({
      take: 6,
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: { chapters: true, youtubeClasses: true, studyNotes: true },
        },
      },
    }),
    prisma.youTubeClass.findMany({
      where: { isPopular: true },
      take: 4,
      orderBy: { createdAt: 'desc' },
      include: { subject: true, chapter: true },
    }),
    prisma.file.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: { subject: true, chapter: true, topic: true },
    }),
    prisma.communityResource.findMany({ take: 3, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, category: true, description: true, driveShareUrl: true, suggestionUrl: true } }),
  ]);

  return (
    <div className="space-y-12 pb-16">
      <section className="bg-slate-900 text-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-medium text-indigo-300 border border-indigo-400/30">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Public Academic Portal • No Login Required</span>
          </span>
          <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight">
            BraKet ⟨φ|ψ⟩
          </h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-slate-300">
            Find subject-wise and chapter-wise YouTube classes, topic-wise Google Drive PDF & image notes, and instant answers from Campus Assistant in Bangla, English, or Banglish.
          </p>
          <form action="/search" method="GET" className="mt-6 flex flex-col sm:flex-row gap-2 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="search"
                name="q"
                required
                minLength={2}
                placeholder="বাংলা, English বা Banglish-এ Subject, Chapter, Topic, PDF বা Class খুঁজুন..."
                aria-label="Search academic resources"
                autoComplete="off"
                className="w-full rounded-xl bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Search Resources
            </button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-6 shadow-sm dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950 sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">Beyond the syllabus</span>
              <h2 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">Study Plans, Exam Routines & More</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">Find and share exam schedules, study plans, class routines, suggestions and other useful academic PDFs—all in one community library.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/community-resources" className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Explore resources <ArrowRight className="h-4 w-4" /></Link>
                <Link href="/community-resources/upload" className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:border-slate-600 dark:bg-slate-800 dark:text-indigo-200">Share a PDF</Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:w-64">
              {['Study plans','Exam dates','Class routines','Suggestions'].map((label) => <div key={label} className="rounded-xl border border-white bg-white/80 px-3 py-3 text-xs font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">{label}</div>)}
            </div>
          </div>
          {communityResources.length > 0 && <div className="mt-5 grid gap-2 border-t border-indigo-100 pt-4 dark:border-slate-700 sm:grid-cols-3">
            {communityResources.map((resource) => <a key={resource.id} href={resource.driveShareUrl || resource.suggestionUrl || '/community-resources'} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-white/80 p-3 hover:bg-white dark:bg-slate-800 dark:hover:bg-slate-700"><span className="text-[10px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">{resource.category}</span><span className="mt-1 block text-sm font-semibold text-slate-900 dark:text-white">{resource.title}</span></a>)}
          </div>}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Explore BraKet Subjects</h2>
            <p className="text-xs text-slate-500">Browse the complete Physics curriculum and shared learning resources.</p>
          </div>
          <Link href="/subjects" className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600">
            <span>View All</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject) => (
            <div
              key={subject.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition"
            >
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span className="font-mono font-semibold text-indigo-600">{subject.code || 'NO-CODE'}</span>
                {subject.isSampleData && (
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 border border-amber-200">
                    Sample Data
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-base font-bold text-slate-900">{subject.name}</h3>
              <p className="mt-1 text-xs text-slate-600 line-clamp-2">{subject.description}</p>
              <div className="mt-4 flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                  {subject._count.chapters} Chapters
                </span>
                <span className="inline-flex items-center gap-1">
                  <Video className="h-3.5 w-3.5 text-rose-600" />
                  {subject._count.youtubeClasses} Classes
                </span>
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5 text-emerald-600" />
                  {subject._count.studyNotes} Notes
                </span>
              </div>
              <Link
                href={`/subjects/${subject.id}`}
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-600 transition"
              >
                View Subject
              </Link>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Popular YouTube Classes</h2>
          <div className="mt-4 space-y-3">
            {popularVideos.map((vid) => (
              <div key={vid.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
                <div>
                  <span className="text-[11px] font-semibold text-indigo-600">
                    {vid.subject.name} • Ch {vid.chapter.chapterNumber}
                  </span>
                  <MathTitle text={vid.title} className="block text-sm font-bold leading-relaxed text-slate-900" mathClassName="text-[0.98em]" />
                </div>
                <a
                  href={vid.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Watch
                </a>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold text-slate-900">Recently Uploaded Google Drive Notes</h2>
          <div className="mt-4 space-y-3">
            {recentFiles.map((file) => (
              <div key={file.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5">
                <div>
                  <span className="text-[11px] font-semibold text-emerald-700">
                    {file.fileType} • {(file.fileSize / 1024).toFixed(0)} KB • {file.subject.name}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900">{file.fileName}</h3>
                </div>
                <a
                  href={file.driveShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                >
                  Open Drive
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
