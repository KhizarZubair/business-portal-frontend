"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, Link2, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useWorkspace } from "@/context/WorkspaceContext";
type PortalUser = { id: number; name: string; email: string };
type AuthState = "checking" | "authenticated" | "unavailable";
const navigation = [{ href: "/dashboard", label: "Overview", icon: LayoutDashboard }, { href: "/integrations", label: "Connected Apps", icon: Link2 }];
export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(); const router = useRouter(); const { theme, toggleTheme } = useWorkspace();
  const [mobileNav, setMobileNav] = useState(false); const [authState, setAuthState] = useState<AuthState>("checking");
  const [user, setUser] = useState<PortalUser | null>(null); const [signingOut, setSigningOut] = useState(false);
  const [retryKey, setRetryKey] = useState(0); const [verifiedPath, setVerifiedPath] = useState<string | null>(null); const [verifiedRetryKey, setVerifiedRetryKey] = useState<number | null>(null);
  const isAuthPage = pathname === "/login" || pathname === "/register";
  const visibleAuthState = verifiedPath === pathname && verifiedRetryKey === retryKey ? authState : "checking";
  useEffect(() => {
    if (isAuthPage) return;
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      if (response.status === 401) { router.replace("/login"); return; }
      if (!response.ok) { setAuthState("unavailable"); setVerifiedPath(pathname); setVerifiedRetryKey(retryKey); return; }
      const result = await response.json();
      setUser(result?.data?.user ?? null); setAuthState("authenticated"); setVerifiedPath(pathname); setVerifiedRetryKey(retryKey);
    }).catch(() => {
      if (!controller.signal.aborted) { setAuthState("unavailable"); setVerifiedPath(pathname); setVerifiedRetryKey(retryKey); }
    });
    return () => controller.abort();
  }, [isAuthPage, pathname, router, retryKey]);
  async function logout() {
    setSigningOut(true);
    try { await fetch("/api/auth/logout", { method: "POST" }); }
    finally { router.replace("/login"); router.refresh(); }
  }
  if (isAuthPage) return <>{children}</>;
  if (visibleAuthState !== "authenticated") return <div className="flex min-h-screen items-center justify-center bg-slate-50 px-5 text-center"><div className="max-w-sm"><div className="mx-auto mb-3 h-9 w-9 animate-pulse rounded-xl bg-indigo-100" /><p className="text-sm font-semibold text-slate-800">{visibleAuthState === "unavailable" ? "Portal API is unavailable" : "Loading your workspace…"}</p>{visibleAuthState === "unavailable" && <p className="mt-2 text-xs text-slate-500">Check that the Laravel API is running, then refresh this page.</p>}{visibleAuthState === "unavailable" && <button onClick={() => setRetryKey((value) => value + 1)} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">Try again</button>}</div></div>;
  return (
    <div className="h-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {mobileNav && <button aria-label="Close navigation" className="fixed inset-0 z-40 bg-slate-950/40 md:hidden" onClick={() => setMobileNav(false)} />}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:px-4">
        <div className="flex min-w-0 items-center gap-3"><button className="grid h-9 w-9 place-items-center md:hidden" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={18} /></button><div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-600 text-xs font-bold text-white shadow-sm">UBW</div><div className="min-w-0"><div className="truncate text-sm font-semibold">Universal Business Workspace</div><p className="hidden text-[11px] text-slate-500 dark:text-slate-400 md:block">Your LinkedIn workspace</p></div></div>
        <div className="flex shrink-0 items-center gap-2"><span className="hidden max-w-48 truncate text-xs text-slate-500 sm:inline">{user?.name}</span><button onClick={toggleTheme} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800" aria-label="Toggle theme">{theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}</button><button onClick={logout} disabled={signingOut} className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"><LogOut size={14} /><span className="hidden sm:inline">{signingOut ? "Signing out…" : "Sign out"}</span></button></div>
      </header>
      <div className="flex h-[calc(100vh-3.5rem)]">
        <aside className={`fixed inset-y-14 left-0 z-50 flex w-60 flex-col justify-between border-r border-slate-200 bg-white p-3 transition-transform dark:border-slate-800 dark:bg-slate-900 md:static md:inset-auto md:z-auto md:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}>
          <div><button className="mb-3 ml-auto grid h-8 w-8 place-items-center md:hidden" onClick={() => setMobileNav(false)} aria-label="Close navigation"><X size={18} /></button><div className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Workspace</div><nav className="space-y-1">{navigation.map((item) => { const active = pathname.startsWith(item.href); const Icon = item.icon; return <Link key={item.href} href={item.href} onClick={() => setMobileNav(false)} className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-xs font-medium ${active ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}><Icon size={15} />{item.label}</Link>; })}</nav></div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/70"><p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">Private workspace</p><p className="mt-1 break-all text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{user?.email}</p><p className="mt-2 text-[10px] text-slate-400">Your connected account data is isolated from other users.</p></div>
        </aside>
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
