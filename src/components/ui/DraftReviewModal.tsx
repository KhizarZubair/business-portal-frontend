"use client";

import { useEffect, useState } from "react";
import { Copy, X } from "lucide-react";

export default function DraftReviewModal({ open, title, initialDraft, onClose, onCopy }: { open: boolean; title: string; initialDraft: string; onClose: () => void; onCopy: (draft: string) => void }) {
  const [draft, setDraft] = useState(initialDraft);
  useEffect(() => setDraft(initialDraft), [initialDraft, open]);
  useEffect(() => { if (!open) return; const close = (event: KeyboardEvent) => event.key === "Escape" && onClose(); window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [open, onClose]);
  if (!open) return null;
  return <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label={title}><div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"><div className="flex items-start justify-between"><div><h2 className="text-sm font-bold">{title}</h2><p className="mt-1 text-[11px] text-slate-500">Review and edit before copying.</p></div><button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Close"><X size={16}/></button></div><textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={10} className="mt-4 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800"/><div className="mt-4 flex justify-end gap-2"><button onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700">Cancel</button><button onClick={() => onCopy(draft)} className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white"><Copy size={14}/>Copy Draft</button></div></div></div>;
}
