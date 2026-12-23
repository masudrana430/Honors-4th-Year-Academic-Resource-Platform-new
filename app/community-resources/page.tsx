import Link from 'next/link';
import { CalendarDays, FileText, ExternalLink, Plus, BookOpen } from 'lucide-react';
import { prisma } from '@/lib/prisma/client';
import CommunityResourceActions from '@/components/community-resources/CommunityResourceActions';

export const dynamic = 'force-dynamic';

export default async function CommunityResourcesPage() {
  const resources = await prisma.communityResource.findMany({ orderBy: { createdAt: 'desc' } });
  const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      <section className="rounded-3xl bg-slate-950 p-6 text-white sm:p-9">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-400/10 px-3 py-1 text-xs font-semibold text-indigo-200"><CalendarDays className="h-4 w-4" /> Beyond the syllabus</span>
        <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">Community Academic Resources</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">A shared place for study plans, exam dates, class routines, suggestions, notices and other useful academic PDFs.</p>
        <Link href="/community-resources/upload" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-400"><Plus className="h-4 w-4" /> Share a resource</Link>
        <div className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{categories.map((category) => <div key={category} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-xs font-semibold text-slate-200">{category}</div>)}</div>
      </section>
      <div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-900 dark:text-white">Shared resources</h2><p className="text-xs text-slate-500">{resources.length} community resources</p></div><Link href="/community-resources/upload" className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">Upload PDF</Link></div>
      {resources.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center"><BookOpen className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 font-semibold text-slate-800 dark:text-white">No community resources yet</p><p className="mt-1 text-sm text-slate-500">Be the first to share a study plan, exam routine or academic PDF.</p></div> :
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{resources.map((resource) => <article key={resource.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">{resource.category}</span><h3 className="mt-3 break-words text-base font-bold text-slate-900 dark:text-white">{resource.title}</h3>{resource.description && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">{resource.description}</p>}<div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800"><div className="min-w-0"><p className="text-[11px] text-slate-500">{resource.author ? `Shared by ${resource.author}` : 'Community contribution'}</p><p className="text-[10px] text-slate-400">{new Date(resource.createdAt).toLocaleDateString()}</p></div>{resource.driveShareUrl && <a href={resource.driveShareUrl} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-600"><FileText className="h-3.5 w-3.5" /> Open PDF <ExternalLink className="h-3 w-3" /></a>}</div>{resource.suggestionUrl && <a href={resource.suggestionUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 dark:border-violet-900 dark:bg-violet-950/30 dark:text-violet-300"><ExternalLink className="h-3.5 w-3.5" /> Open suggestion / social link</a>}<CommunityResourceActions id={resource.id} title={resource.title} category={resource.category} description={resource.description} author={resource.author} url={resource.driveShareUrl || ''} suggestionUrl={resource.suggestionUrl || ''} /></article>)}</div>}
    </div>
  );
}
