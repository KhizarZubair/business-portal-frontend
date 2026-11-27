"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, LoaderCircle, Unplug, UserRound } from "lucide-react";

type LinkedInAccount = {
  id: number;
  account_type: string;
  provider_account_id: string;
  display_name: string | null;
  email: string | null;
  picture_url: string | null;
  scopes: string[];
  status: string;
  token_expires_at: string | null;
};

type ConnectionResponse = {
  accounts: LinkedInAccount[];
  setup?: {
    scopes?: string[];
  };
  capabilities?: {
    publishing?: boolean;
    publishing_reason?: string | null;
  };
};

async function fetchLinkedInConnection(): Promise<ConnectionResponse> {
  const response = await fetch("/api/portal/integrations/linkedin", { cache: "no-store" });
  const result = await response.json();

  if (!response.ok) {
    throw new Error(result?.message ?? "Unable to load LinkedIn connection.");
  }

  return result.data as ConnectionResponse;
}

export default function LinkedInIntegrationPanel() {
  const [connection, setConnection] = useState<ConnectionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadConnection = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setConnection(await fetchLinkedInConnection());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load LinkedIn connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const status = new URLSearchParams(window.location.search).get("linkedin");

    async function loadInitialConnection() {
      try {
        const data = await fetchLinkedInConnection();
        if (active) setConnection(data);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Unable to load LinkedIn connection.");
      } finally {
        if (active) {
          setLoading(false);
          if (status === "connected") {
            setNotice("Your LinkedIn account is connected.");
          } else if (status === "cancelled") {
            setNotice("LinkedIn connection was cancelled.");
          } else if (status === "failed") {
            setError("LinkedIn could not complete the connection. Please try again.");
          }
        }
      }
    }

    void loadInitialConnection();
    return () => {
      active = false;
    };
  }, []);

  async function connect() {
    setWorking(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/portal/integrations/linkedin/redirect", { cache: "no-store" });
      const result = await response.json();

      if (!response.ok || typeof result?.data?.authorization_url !== "string") {
        throw new Error(
          response.status === 503
            ? "LinkedIn connection is currently unavailable. Please try again later."
            : result?.message ?? "Unable to start LinkedIn connection.",
        );
      }

      window.location.assign(result.data.authorization_url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to start LinkedIn connection.");
      setWorking(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect LinkedIn from this Business Portal account?")) return;

    setWorking(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/portal/integrations/linkedin", { method: "DELETE" });
      const result = await response.json();

      if (!response.ok) throw new Error(result?.message ?? "Unable to disconnect LinkedIn.");

      setNotice("LinkedIn account disconnected.");
      await loadConnection();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to disconnect LinkedIn.");
    } finally {
      setWorking(false);
    }
  }

  const account = connection?.accounts?.[0] ?? null;
  const configuredScopes = connection?.setup?.scopes ?? [];

  return (
    <div className="mx-auto max-w-[1050px] space-y-6">
      <Link href="/integrations" className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-indigo-700">
        <ArrowLeft size={14} />
        Back to Connected Apps
      </Link>

      <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-sky-50 text-lg font-extrabold text-sky-700">in</span>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">LinkedIn</h1>
            <p className="mt-1 text-sm text-slate-500">Connect and manage your LinkedIn account.</p>
          </div>
        </div>
        <span className={account ? "rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700" : "rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600"}>
          {account ? "Connected" : "Not connected"}
        </span>
      </section>

      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
            <LoaderCircle size={17} className="animate-spin" />
            Loading LinkedIn account…
          </div>
        ) : account ? (
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              {account.picture_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={account.picture_url} alt="" className="h-14 w-14 rounded-full object-cover" />
              ) : (
                <span className="grid h-14 w-14 place-items-center rounded-full bg-slate-100 text-slate-500">
                  <UserRound size={23} />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{account.display_name ?? "LinkedIn member"}</p>
                <p className="mt-1 truncate text-xs text-slate-500">{account.email ?? "Email not shared"}</p>
                <p className="mt-1 text-[11px] text-emerald-700">LinkedIn account connected successfully</p>
              </div>
            </div>
            <button type="button" onClick={disconnect} disabled={working} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50">
              {working ? <LoaderCircle size={14} className="animate-spin" /> : <Unplug size={14} />}
              {working ? "Please wait…" : "Disconnect LinkedIn"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center py-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-sky-50 text-2xl font-extrabold text-sky-700">in</span>
            <h2 className="mt-5 text-base font-bold text-slate-900">Connect your LinkedIn account</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500">Link your account to start using LinkedIn with Business Portal.</p>
            <button type="button" onClick={connect} disabled={working} className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">
              {working ? <LoaderCircle size={15} className="animate-spin" /> : <ExternalLink size={15} />}
              {working ? "Connecting…" : "Connect LinkedIn"}
            </button>
          </div>
        )}
      </section>

      {connection && configuredScopes.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-[11px] font-semibold text-slate-700">Configured OAuth scopes</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {configuredScopes.map((scope) => (
              <span key={scope} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] text-slate-600">{scope}</span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
