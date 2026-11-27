"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  CircleDot,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  X,
} from "lucide-react";

type AuthUser = {
  id: number;
  name: string;
  email: string;
};

type AuthState = "loading" | "authenticated" | "unauthenticated";

const PRIMARY_NAV = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/integrations", label: "Connected Apps", icon: Link2 },
  { href: "/integrations/linkedin#posts", label: "Posts Studio", icon: Send },
];

const PUBLIC_PATHS = ["/login", "/register"];

export default function WorkspaceShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isPublicPage = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

  useEffect(() => {
    let active = true;

    async function checkSession() {
      if (isPublicPage) {
        if (active) setAuthState("unauthenticated");
        return;
      }

      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!active) return;

        if (res.ok) {
          const data = await res.json();
          setUser(data.user ?? null);
          setAuthState("authenticated");
        } else {
          setUser(null);
          setAuthState("unauthenticated");
          window.location.replace("/login");
        }
      } catch {
        if (active) {
          setAuthState("unauthenticated");
          window.location.replace("/login");
        }
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, [pathname, isPublicPage]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.replace("/login");
    }
  }

  if (isPublicPage) {
    return <>{children}</>;
  }

  const visibleAuthState: AuthState =
    authState === "authenticated" ? "authenticated" : "loading";

  if (visibleAuthState !== "authenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7]">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm text-slate-600 shadow-xs">
          <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-600" />
          Loading your workspace…
        </div>
      </div>
    );
  }

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-3 py-4">
      <div className="space-y-6">
        <div>
          {(!collapsed || isMobile) && (
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
          )}
          <nav className="mt-2 space-y-1" aria-label="Workspace navigation">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const itemPath = item.href.split("#")[0].replace(/\/$/, "");
              const active =
                itemPath === "/integrations"
                  ? pathname === itemPath
                  : pathname === itemPath || pathname.startsWith(itemPath + "/");

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed && !isMobile ? item.label : undefined}
                  className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none ${
                    active
                      ? "bg-indigo-100 text-indigo-800 shadow-2xs ring-1 ring-indigo-300/80"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon
                      size={18}
                      className={
                        active
                          ? "shrink-0 text-indigo-600"
                          : "shrink-0 text-slate-400 group-hover:text-slate-600"
                      }
                    />
                    {(!collapsed || isMobile) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {active && (!collapsed || isMobile) && (
                    <ChevronRight size={15} className="shrink-0 text-indigo-400" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {(!collapsed || isMobile) && (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <CircleDot size={13} className="text-emerald-500" />
              Portal Status
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Core workspace and account integrations active.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        {!isMobile && (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 lg:flex"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            {!collapsed && <span>Collapse sidebar</span>}
          </button>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
        >
          <LogOut size={16} className="shrink-0" />
          {(!collapsed || isMobile) && (
            <span>{loggingOut ? "Signing out…" : "Sign out"}</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-slate-900">
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/90 bg-white px-4 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          <Link href="/dashboard" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-600 text-xs font-bold text-white shadow-xs">
              UBW
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900">
                Universal Business Workspace
              </span>
              <span className="hidden text-[11px] text-slate-400 sm:block">
                Business operations &amp; connected tools
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <div className="hidden items-center gap-2.5 rounded-full border border-slate-200/80 bg-slate-50/70 py-1 pl-1.5 pr-3 sm:flex">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
                {(user.name || user.email || "U").charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[160px] truncate text-xs font-medium text-slate-700">
                {user.name || user.email}
              </span>
            </div>
          )}
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-4rem)]">
        <aside
          className={`hidden shrink-0 border-r border-slate-200/90 bg-white transition-all duration-150 lg:sticky lg:top-16 lg:block lg:h-[calc(100vh-4rem)] ${
            collapsed ? "w-[72px]" : "w-64"
          }`}
        >
          {renderNavContent(false)}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="fixed inset-y-0 left-0 top-16 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-xl">
              {renderNavContent(true)}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
