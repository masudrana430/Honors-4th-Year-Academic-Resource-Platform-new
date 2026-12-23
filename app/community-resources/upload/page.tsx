'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, FileUp, Link2, CalendarDays } from 'lucide-react';
import { MAX_NOTE_UPLOAD_BYTES, uploadCommunityResourceFile, saveCommunityResourceLink } from '@/lib/notes/client-upload';

const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];

export default function CommunityResourceUploadPage() {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Study Plan');
  const [description, setDescription] = useState('');
  const [author, setAuthor] = useState('');
  const [password, setPassword] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [suggestionUrl, setSuggestionUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file && !url.trim() && !suggestionUrl.trim()) return setMessage('Add a PDF, a PDF link, or a suggestion/social-media link.');
    if (file && (url.trim() || suggestionUrl.trim())) return setMessage('Choose either a PDF file or a link submission, not both.');
    if (file && (file.type !== 'application/pdf' || file.size > MAX_NOTE_UPLOAD_BYTES)) return setMessage('Choose a valid PDF no larger than 25 MB.');
    setBusy(true); setProgress(0); setMessage('');
    try {
      const metadata = { title, category, description, author, suggestionUrl: suggestionUrl.trim() };
      if (url.trim() || (!file && suggestionUrl.trim())) {
        await saveCommunityResourceLink({ url: url.trim(), password, metadata });
      } else if (file) {
        await uploadCommunityResourceFile({ file, password, metadata, onProgress: setProgress });
      }
      setTitle(''); setDescription(''); setAuthor(''); setPassword(''); setFile(null); setUrl(''); setSuggestionUrl('');
      const input = document.getElementById('community-pdf-file') as HTMLInputElement | null;
      if (input) input.value = '';
      setMessage('Your resource has been published and is now visible in the community library.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not publish this resource.');
    } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
    <Link href="/community-resources" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-300"><ArrowLeft className="h-4 w-4" /> Back to community resources</Link>
    <section className="mt-5 rounded-3xl bg-slate-950 p-6 text-white"><span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-300"><CalendarDays className="h-4 w-4" /> Beyond the syllabus</span><h1 className="mt-2 text-2xl font-extrabold">Share a Community Resource</h1><p className="mt-2 text-sm leading-6 text-slate-300">Contribute PDFs, Facebook suggestions, social-media posts, study plans, exam schedules and other academic resources for everyone.</p></section>
    <form onSubmit={submit} className="mt-5 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div><label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-200">Resource category *</label><select required value={category} onChange={e=>setCategory(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900">{categories.map(x=><option key={x}>{x}</option>)}</select></div>
      <div><label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-200">Resource title *</label><input required minLength={3} maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Honours 4th Year Final Exam Routine 2027" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm text-slate-900" /></div>
      <div><label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-200">Details / description</label><textarea rows={4} maxLength={2000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Add exam session, applicable department, date range or other helpful context…" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm text-slate-900" /></div>
      <div><label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-200">Contributor name (optional)</label><input maxLength={120} value={author} onChange={e=>setAuthor(e.target.value)} placeholder="Your name" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm text-slate-900" /></div>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white"><FileUp className="h-4 w-4 text-indigo-600" /> Upload PDF file</p><input id="community-pdf-file" type="file" accept=".pdf,application/pdf" onChange={e=>{const f=e.target.files?.[0]||null;setFile(f);if(f){setUrl('');setSuggestionUrl('');}}} className="mt-3 w-full rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-700 dark:text-slate-200" />{file && <p className="mt-2 text-xs text-slate-500">{file.name} · {(file.size/1024/1024).toFixed(2)} MB</p>}<p className="mt-2 text-xs text-slate-500">PDF only · Maximum 25 MB · Stored in BraKet Google Drive.</p></div>
      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900 dark:bg-indigo-950/30"><p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white"><Link2 className="h-4 w-4 text-indigo-600" /> Or paste a PDF, Google Drive or social-media link</p><input type="url" inputMode="url" maxLength={2048} value={url} onChange={e=>{setUrl(e.target.value);if(e.target.value.trim()){setFile(null);setSuggestionUrl('');const input=document.getElementById('community-pdf-file') as HTMLInputElement|null;if(input)input.value='';}}} placeholder="Facebook, Instagram, YouTube, Google Drive or direct PDF URL" className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900" /><p className="mt-2 text-xs leading-5 text-slate-500">A Facebook or other supported social-media link can be submitted alone. No PDF or Google Drive upload is required.</p></div>
      <div className="rounded-xl border border-violet-100 bg-violet-50/50 p-4 dark:border-violet-900 dark:bg-violet-950/20"><p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-white"><Link2 className="h-4 w-4 text-violet-600" /> Additional suggestion link (optional)</p><input type="url" inputMode="url" maxLength={2048} value={suggestionUrl} onChange={e=>{setSuggestionUrl(e.target.value);if(e.target.value.trim()){setFile(null);setUrl('');const input=document.getElementById('community-pdf-file') as HTMLInputElement|null;if(input)input.value='';}}} placeholder="Another Facebook / Instagram / YouTube / other reference" className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-900" /><p className="mt-2 text-xs leading-5 text-slate-500">Use this if you want to attach an extra reference link alongside a PDF or another link.</p></div>
      <div><label className="mb-1 block text-sm font-semibold text-slate-700 dark:text-slate-200">Contribution password *</label><input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter the upload password" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm text-slate-900" /></div>
      <button type="submit" disabled={busy || !title.trim() || (!file && !url.trim() && !suggestionUrl.trim()) || Boolean(file && (file.size>MAX_NOTE_UPLOAD_BYTES || file.type!=='application/pdf'))} className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50">{busy ? (file ? `Uploading PDF… ${progress}%` : 'Publishing resource…') : 'Publish community resource'}</button>
      {message && <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">{message}</p>}
    </form>
  </div>;
}
