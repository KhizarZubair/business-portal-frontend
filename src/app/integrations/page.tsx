import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Link2, ShieldCheck } from "lucide-react";

export const instant = false;

export default function IntegrationsPage() {
  return (
    <div className="mx-auto max-w-[1100px] space-y-6">
      <section>
        <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-600">
          <ShieldCheck size={14} /> Integration hub
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-[30px]">
          Connected Apps
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Connect the LinkedIn account you want to use in this workspace. Other
          providers are intentionally not enabled in this phase.
        </p>
      </section>
      <article className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sky-50 text-lg font-extrabold text-sky-700">
          in
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-slate-900">LinkedIn</h2>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
              OAuth connection
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Connect a personal member identity. Company Page access depends on
            additional LinkedIn permissions and product approval.
          </p>
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400">
            <CheckCircle2 size={13} /> LinkedIn login happens on LinkedIn&apos;s
            official website
          </p>
        </div>
        <Link
          href="/integrations/linkedin"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
        >
          View connection <ArrowUpRight size={14} />
        </Link>
      </article>
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <Link2 size={16} className="mt-0.5 shrink-0 text-slate-500" />
        <p>
          Only LinkedIn is listed here for the current implementation. Additional
          apps will be added after their API access and data permissions are
          reviewed.
        </p>
      </div>
    </div>
  );
}
