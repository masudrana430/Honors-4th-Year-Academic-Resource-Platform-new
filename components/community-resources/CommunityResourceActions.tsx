'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

const categories = ['Study Plan', 'Exam Schedule', 'Class Routine', 'Exam Suggestion', 'Academic Notice', 'Other'];

export default function CommunityResourceActions({
  id, title, category, description, author, url, suggestionUrl,
}: {
  id: string; title: string; category: string; description: string; author: string | null; url: string; suggestionUrl: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const [draftCategory, setDraftCategory] = useState(category);
  const [draftDescription, setDraftDescription] = useState(description);
  const [draftAuthor, setDraftAuthor] = useState(author || '');
  const [draftUrl, setDraftUrl] = useState(url);
  const [draftSuggestionUrl, setDraftSuggestionUrl] = useState(suggestionUrl);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function update(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(''); setIsError(false);
    try {
      const response = await fetch('/api/community-resources/' + id, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-content-upload-password': password },
        body: JSON.stringify({ title: draftTitle, category: draftCategory, description: draftDescription, author: draftAuthor, url: draftUrl, suggestionUrl: draftSuggestionUrl }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this resource.');
      setMessage('Resource updated successfully.');
      setEditing(false); setPassword('');
      router.refresh();
    } catch (error) {
      setIsError(true); setMessage(error instanceof Error ? error.message : 'Update failed.');
    } finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true); setMessage(''); setIsError(false);
    try {
      const response = await fetch('/api/community-resources/' + id, {
        method: 'DELETE',
        headers: { 'x-content-upload-password': password },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not delete this resource.');
      setMessage('Resource deleted successfully.');
      setConfirmDelete(false); setPassword('');
      router.refresh();
    } catch (error) {
      setIsError(true); setMessage(error instanceof Error ? error.message : 'Delete failed.');
    } finally { setBusy(false); }
  }

  return <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
    {message && <p role="status" className={'rounded-lg border p-2 text-xs ' + (isError ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700')}>{message}</p>}
    {!editing && !confirmDelete && <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => { setEditing(true); setMessage(''); setConfirmDelete(false); }} className="rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">Edit resource</button>
      <button type="button" onClick={() => { setConfirmDelete(true); setMessage(''); setEditing(false); }} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50">Delete resource</button>
    </div>}
    {editing && <form onSubmit={update} className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/20">
      <p className="text-xs font-bold text-slate-800 dark:text-white">Edit community resource</p>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Title
        <input required minLength={3} maxLength={180} value={draftTitle} onChange={e=>setDraftTitle(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Category
        <select value={draftCategory} onChange={e=>setDraftCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900">{categories.map(x=><option key={x}>{x}</option>)}</select>
      </label>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Details
        <textarea rows={3} maxLength={2000} value={draftDescription} onChange={e=>setDraftDescription(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Contributor
        <input maxLength={120} value={draftAuthor} onChange={e=>setDraftAuthor(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">PDF / Google Drive link (optional)
        <input type="url" maxLength={2048} value={draftUrl} onChange={e=>setDraftUrl(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Suggestion / social media link (optional)
        <input type="url" maxLength={2048} value={draftSuggestionUrl} onChange={e=>setDraftSuggestionUrl(e.target.value)} placeholder="Facebook, Instagram, YouTube, etc." className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" />
      </label>
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Content password
        <input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900" placeholder="Enter shared content password" />
      </label>
      <div className="flex gap-2"><button disabled={busy} className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy?'Saving…':'Save changes'}</button><button type="button" disabled={busy} onClick={()=>{setEditing(false);setPassword('');}} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button></div>
    </form>}
    {confirmDelete && <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-3 dark:bg-red-950/20">
      <p className="text-xs font-semibold text-red-800 dark:text-red-300">Delete this resource from the BraKet database? Its Google Drive PDF will remain untouched.</p>
      <label className="block text-xs font-semibold text-red-800 dark:text-red-300">Content password
        <input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-slate-900" placeholder="Enter shared content password" />
      </label>
      <div className="flex gap-2"><button type="button" disabled={busy||!password} onClick={remove} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy?'Deleting…':'Delete from database'}</button><button type="button" disabled={busy} onClick={()=>{setConfirmDelete(false);setPassword('');}} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button></div>
    </div>}
  </div>;
}
