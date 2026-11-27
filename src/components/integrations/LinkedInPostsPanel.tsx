"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Film,
  ImagePlus,
  LoaderCircle,
  Pencil,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from "lucide-react";

type ConnectedAppItem = {
  id?: number;
  provider?: string;
  account_type?: string;
  provider_account_id?: string;
  display_name?: string | null;
  email?: string | null;
  status?: string;
  capabilities?: {
    publishing?: boolean;
    publishing_reason?: string | null;
  };
};

type LinkedInPost = {
  id: number;
  provider: string;
  connected_account_id: number | null;
  content: string;
  status: "draft" | "scheduled" | "publishing" | "published" | "failed" | "cancelled" | string;
  scheduled_for: string | null;
  published_at: string | null;
  provider_post_id: string | null;
  error_message: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type LinkedInPostsPanelProps = {
  isConnected: boolean;
  canPublish: boolean;
  publishingReason?: string | null;
  connectedAccounts?: ConnectedAppItem[];
};

type ApiResult<T> = {
  message?: string;
  data?: T;
};

type AttachedMedia = {
  kind: "image" | "video";
  fileName: string;
  sizeBytes: number;
  previewUrl: string;
};

const TARGET_CHANNELS = [
  { id: "linkedin", label: "LinkedIn", supportsMedia: "Image & Video" },
  { id: "instagram", label: "Instagram", supportsMedia: "Image & Video" },
  { id: "facebook", label: "Facebook", supportsMedia: "Image & Video" },
  { id: "x", label: "X (Twitter)", supportsMedia: "Image & Video" },
] as const;

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

function toDatetimeLocalValue(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function readJson<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return (await response.json()) as ApiResult<T>;
  } catch {
    return {};
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "published":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "scheduled":
    case "publishing":
      return "border-indigo-200 bg-indigo-50 text-indigo-700";
    case "failed":
      return "border-rose-200 bg-rose-50 text-rose-700";
    case "cancelled":
      return "border-slate-200 bg-slate-100 text-slate-600";
    default:
      return "border-amber-200 bg-amber-50 text-amber-800";
  }
}

export default function LinkedInPostsPanel({
  isConnected,
  canPublish,
  publishingReason,
  connectedAccounts = [],
}: LinkedInPostsPanelProps) {
  const [posts, setPosts] = useState<LinkedInPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedFilter, setLoadedFilter] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"draft" | "schedule" | "publish_now" | null>(null);
  const [busyPostId, setBusyPostId] = useState<number | null>(null);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [media, setMedia] = useState<AttachedMedia | null>(null);
  const [selectedTargets, setSelectedTargets] = useState<string[]>(["linkedin"]);
  const [scheduledFor, setScheduledFor] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 60 * 60 * 1000)),
  );
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const activeProviders = useMemo(() => {
    const set = new Set<string>();
    if (isConnected) set.add("linkedin");
    for (const acc of connectedAccounts) {
      if (acc.provider && acc.status === "connected") {
        set.add(acc.provider.toLowerCase());
      }
    }
    return set;
  }, [connectedAccounts, isConnected]);

  useEffect(() => {
    if (isConnected && selectedTargets.length === 0) {
      setSelectedTargets(["linkedin"]);
    }
  }, [isConnected, selectedTargets.length]);

  useEffect(() => {
    return () => {
      if (media?.previewUrl) {
        URL.revokeObjectURL(media.previewUrl);
      }
    };
  }, [media]);

  function handleMediaSelect(kind: "image" | "video", file: File | undefined) {
    if (!file) return;
    if (media?.previewUrl) {
      URL.revokeObjectURL(media.previewUrl);
    }
    const previewUrl = URL.createObjectURL(file);
    setMedia({
      kind,
      fileName: file.name,
      sizeBytes: file.size,
      previewUrl,
    });
    setError("");
  }

  function clearMedia() {
    if (media?.previewUrl) {
      URL.revokeObjectURL(media.previewUrl);
    }
    setMedia(null);
  }

  function toggleTargetApp(channelId: string) {
    setSelectedTargets((prev) =>
      prev.includes(channelId) ? prev.filter((item) => item !== channelId) : [...prev, channelId],
    );
  }

  const loadPosts = useCallback(async (filterValue = statusFilter) => {
    setLoading(true);
    try {
      const query = filterValue !== "all" ? `?status=${encodeURIComponent(filterValue)}` : "";
      const response = await fetch(`/api/portal/integrations/linkedin/posts${query}`, {
        cache: "no-store",
      });
      const result = await readJson<LinkedInPost[]>(response);
      if (!response.ok) throw new Error(result.message ?? "Unable to load LinkedIn posts.");
      setPosts(Array.isArray(result.data) ? result.data : []);
      setLoadedFilter(filterValue);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load LinkedIn posts.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (loadedFilter !== statusFilter) {
      const fetchPosts = async () => {
        await loadPosts(statusFilter);
      };
      void fetchPosts();
    }
  }, [loadedFilter, loadPosts, statusFilter]);

  const charCount = content.length;
  const isOverLimit = charCount > 3000;

  const stats = useMemo(() => ({
    scheduled: posts.filter((post) => post.status === "scheduled" || post.status === "publishing").length,
    published: posts.filter((post) => post.status === "published").length,
    drafts: posts.filter((post) => post.status === "draft" || post.status === "failed").length,
  }), [posts]);

  async function handleCreateOrUpdate(action: "draft" | "schedule" | "publish_now") {
    setError("");
    setNotice("");

    const trimmed = content.trim();
    if (!trimmed && !media) {
      setError("Please write a caption or attach an image/video before saving, scheduling, or publishing.");
      return;
    }
    if (isOverLimit) {
      setError("Caption cannot exceed 3,000 characters.");
      return;
    }
    if (action !== "draft" && selectedTargets.length === 0) {
      setError("Select at least one connected app below before scheduling or publishing.");
      return;
    }
    if (action === "schedule" && !scheduledFor) {
      setError("Please choose a date and time to schedule this post.");
      return;
    }
    if (action === "publish_now" && !window.confirm("Publish this post to your selected connected account(s) now?")) {
      return;
    }

    const postText = trimmed || (media ? `[${media.kind === "video" ? "Video" : "Image"}: ${media.fileName}]` : "");

    setSubmitting(action);
    try {
      const scheduledIso = action === "schedule" && scheduledFor
        ? new Date(scheduledFor).toISOString()
        : undefined;

      if (editingPostId !== null && action !== "publish_now") {
        const updatePayload = {
          content: postText,
          status: action === "schedule" ? "scheduled" as const : "draft" as const,
          scheduled_for: action === "schedule" ? scheduledIso ?? null : null,
        };
        const response = await fetch(`/api/portal/integrations/linkedin/posts/${editingPostId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updatePayload),
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) throw new Error(result.message ?? "Unable to update post.");
        setNotice(result.message ?? "Post updated.");
        setEditingPostId(null);
        setContent("");
        clearMedia();
      } else if (editingPostId !== null && action === "publish_now") {
        const updateResponse = await fetch(`/api/portal/integrations/linkedin/posts/${editingPostId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: postText, status: "draft", scheduled_for: null }),
        });
        const updateResult = await readJson<LinkedInPost>(updateResponse);
        if (!updateResponse.ok) throw new Error(updateResult.message ?? "Unable to save changes before publishing.");

        const publishResponse = await fetch(`/api/portal/integrations/linkedin/posts/${editingPostId}/publish`, {
          method: "POST",
        });
        const publishResult = await readJson<LinkedInPost>(publishResponse);
        if (!publishResponse.ok) throw new Error(publishResult.message ?? "Unable to queue post for publishing.");
        setNotice(publishResult.message ?? "Post queued for immediate LinkedIn publishing.");
        setEditingPostId(null);
        setContent("");
        clearMedia();
      } else {
        const createPayload: {
          content: string;
          action: "draft" | "schedule" | "publish_now";
          scheduled_for?: string;
        } = { content: postText, action };

        if (action === "schedule" && scheduledIso) createPayload.scheduled_for = scheduledIso;

        const response = await fetch("/api/portal/integrations/linkedin/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(createPayload),
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) throw new Error(result.message ?? "Unable to submit post.");
        setNotice(result.message ?? "Post submitted.");
        setContent("");
        clearMedia();
      }
      await loadPosts(statusFilter);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to submit post.");
      await loadPosts(statusFilter);
    } finally {
      setSubmitting(null);
    }
  }

  async function handlePublishExisting(postId: number) {
    if (!window.confirm("Publish this saved post now?")) return;
    setBusyPostId(postId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/portal/integrations/linkedin/posts/${postId}/publish`, {
        method: "POST",
      });
      const result = await readJson<LinkedInPost>(response);
      if (!response.ok) throw new Error(result.message ?? "Unable to queue post for publishing.");
      setNotice(result.message ?? "Post queued for immediate publishing.");
      await loadPosts(statusFilter);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to queue post for publishing.");
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleCancelPost(postId: number) {
    if (!window.confirm("Cancel this scheduled post?")) return;
    setBusyPostId(postId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/portal/integrations/linkedin/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      const result = await readJson<LinkedInPost>(response);
      if (!response.ok) throw new Error(result.message ?? "Unable to cancel scheduled post.");
      setNotice(result.message ?? "Scheduled post cancelled.");
      await loadPosts(statusFilter);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to cancel scheduled post.");
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleDeletePost(postId: number) {
    if (!window.confirm("Delete this post record?")) return;
    setBusyPostId(postId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/portal/integrations/linkedin/posts/${postId}`, {
        method: "DELETE",
      });
      const result = await readJson<LinkedInPost>(response);
      if (!response.ok) throw new Error(result.message ?? "Unable to delete post.");
      if (editingPostId === postId) {
        setEditingPostId(null);
        setContent("");
      }
      setNotice(result.message ?? "Post removed.");
      await loadPosts(statusFilter);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete post.");
    } finally {
      setBusyPostId(null);
    }
  }

  function startEditing(post: LinkedInPost) {
    setEditingPostId(post.id);
    setContent(post.content);
    if (post.scheduled_for) {
      const date = new Date(post.scheduled_for);
      if (!Number.isNaN(date.getTime())) setScheduledFor(toDatetimeLocalValue(date));
    }
    setNotice(`Editing post #${post.id} — review changes before saving, scheduling, or publishing.`);
    setError("");
  }

  function stopEditing() {
    setEditingPostId(null);
    setContent("");
    setNotice("");
    setError("");
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Post Composer</h2>
          <p className="mt-1 text-xs text-slate-500">
            Add a caption, attach an image or video, choose connected apps, and publish, schedule, or save as draft.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-medium text-slate-700">Scheduled: {stats.scheduled}</span>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-medium text-emerald-700">Published: {stats.published}</span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-medium text-amber-800">Drafts / Retry: {stats.drafts}</span>
        </div>
      </div>

      {(!isConnected || !canPublish) && (
        <div role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          {!isConnected
            ? "Connect your LinkedIn account above to publish or schedule posts. You can still save drafts."
            : publishingReason ?? "Publishing requires the w_member_social permission. Reconnect LinkedIn after enabling Share on LinkedIn."}
        </div>
      )}

      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}

      <div className="space-y-5">
        {/* Top: Caption + Image / Video Upload */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="linkedin-post-content" className="text-xs font-semibold text-slate-800">
              {editingPostId !== null ? `Edit Caption — Post #${editingPostId}` : "Caption"}
            </label>
            <button
              type="button"
              onClick={() => setContent((previous) => enhanceDraftHook(previous))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
            >
              <Sparkles size={13} />
              Refine Hook (Manual Review)
            </button>
          </div>

          <textarea
            id="linkedin-post-content"
            rows={5}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            maxLength={4000}
            aria-describedby="linkedin-post-helper linkedin-post-count"
            placeholder="Write your post caption here..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span id="linkedin-post-helper">Review caption &amp; media before saving, scheduling, or publishing.</span>
            <span id="linkedin-post-count" className={isOverLimit ? "font-semibold text-rose-600" : ""}>{charCount} / 3000</span>
          </div>

          {/* Add Image or Video Controls */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100">
              <ImagePlus size={14} className="text-indigo-600" />
              Add Image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleMediaSelect("image", e.target.files?.[0])}
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100">
              <Film size={14} className="text-indigo-600" />
              Add Video
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => handleMediaSelect("video", e.target.files?.[0])}
              />
            </label>
          </div>

          {media && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex min-w-0 items-center gap-3">
                {media.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={media.previewUrl}
                    alt={media.fileName}
                    className="h-16 w-16 shrink-0 rounded-lg border border-slate-200 object-cover"
                  />
                ) : (
                  <video
                    src={media.previewUrl}
                    controls
                    className="h-16 w-28 shrink-0 rounded-lg border border-slate-200 bg-slate-950 object-cover"
                  />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-slate-900">{media.fileName}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {media.kind === "video" ? "Video preview" : "Image preview"} • {formatFileSize(media.sizeBytes)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearMedia}
                aria-label="Remove attached media"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Below: Connected Apps Checkboxes + Schedule + Publish / Draft / Cancel */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 md:p-5">
          <div>
            <p className="text-xs font-semibold text-slate-800">Select Connected Apps to Post To</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Check the connected accounts where you want this post to go.
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {TARGET_CHANNELS.map((channel) => {
                const connected = activeProviders.has(channel.id);
                const checked = connected && selectedTargets.includes(channel.id);
                return (
                  <label
                    key={channel.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition ${
                      connected
                        ? checked
                          ? "cursor-pointer border-indigo-500 bg-indigo-50/60 text-slate-900"
                          : "cursor-pointer border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                        : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        disabled={!connected}
                        checked={checked}
                        onChange={() => toggleTargetApp(channel.id)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40"
                      />
                      {channel.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        connected ? "bg-emerald-50 text-emerald-700" : "bg-slate-200/70 text-slate-500"
                      }`}
                    >
                      {connected ? "Connected" : "Not connected"}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="min-w-[220px] flex-1 max-w-xs">
              <label htmlFor="linkedin-schedule-at" className="mb-1 block text-[11px] font-semibold text-slate-700">
                Schedule Date &amp; Time
              </label>
              <input
                id="linkedin-schedule-at"
                type="datetime-local"
                value={scheduledFor}
                onChange={(event) => setScheduledFor(event.target.value)}
                min={toDatetimeLocalValue(new Date())}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={submitting !== null || isOverLimit}
                onClick={() => void handleCreateOrUpdate("draft")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting === "draft" && <LoaderCircle className="animate-spin" size={14} />}
                {editingPostId !== null ? "Save Draft Changes" : "Save Draft"}
              </button>

              <button
                type="button"
                disabled={submitting !== null || !isConnected || !canPublish || isOverLimit}
                onClick={() => void handleCreateOrUpdate("schedule")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting === "schedule" ? <LoaderCircle className="animate-spin" size={14} /> : <CalendarClock size={14} />}
                Schedule Post
              </button>

              <button
                type="button"
                disabled={submitting !== null || !isConnected || !canPublish || isOverLimit}
                onClick={() => void handleCreateOrUpdate("publish_now")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting === "publish_now" ? <LoaderCircle className="animate-spin" size={14} /> : <Send size={14} />}
                Publish Post
              </button>

              <button
                type="button"
                onClick={() => {
                  if (editingPostId !== null) {
                    stopEditing();
                  } else {
                    setContent("");
                    clearMedia();
                    setError("");
                    setNotice("Composer cleared.");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
              >
                <X size={14} />
                {editingPostId !== null ? "Cancel Edit" : "Cancel"}
              </button>
            </div>
          </div>
        </div>

        {/* Queue / Posts History Below */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Saved, Scheduled &amp; Published Posts</h3>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter posts by status"
                value={statusFilter}
                onChange={(event) => {
                  setError("");
                  setStatusFilter(event.target.value);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="scheduled">Scheduled</option>
                <option value="publishing">Publishing</option>
                <option value="published">Published</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <button type="button" onClick={() => {
                  setError("");
                  void loadPosts(statusFilter);
                }} disabled={loading} aria-label="Refresh posts" className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
              <LoaderCircle className="animate-spin" size={15} />
              Loading posts…
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">No posts in this view yet.</div>
          ) : (
            <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
              {posts.map((post) => {
                const isBusy = busyPostId === post.id;
                const canModify = post.status === "draft" || post.status === "failed";
                return (
                  <article key={post.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(post.status)}`}>
                        {post.status === "published" && <CheckCircle2 size={12} />}
                        {(post.status === "scheduled" || post.status === "publishing") && <Clock size={12} />}
                        {post.status === "failed" && <XCircle size={12} />}
                        {post.status}
                      </span>
                      <span className="text-[11px] text-slate-400">#{post.id}</span>
                    </div>
                    <p className="whitespace-pre-line break-words text-xs leading-relaxed text-slate-800">{post.content}</p>
                    <div className="space-y-1 text-[11px] text-slate-500">
                      {post.scheduled_for && <div>Scheduled: {formatDateTime(post.scheduled_for)}</div>}
                      {post.published_at && (
                        <div className="text-emerald-700">
                          Published: {formatDateTime(post.published_at)}
                          {post.provider_post_id ? ` (${post.provider_post_id})` : ""}
                        </div>
                      )}
                      {post.error_message && <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700">{post.error_message}</div>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {canModify && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEditing(post)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                        >
                          <Pencil size={12} />
                          Edit
                        </button>
                      )}
                      {(post.status === "draft" || post.status === "failed") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handlePublishExisting(post.id)}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {isBusy ? "Working…" : "Publish Post"}
                        </button>
                      )}
                      {post.status === "scheduled" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCancelPost(post.id)}
                          className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          {isBusy ? "Working…" : "Cancel Schedule"}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeletePost(post.id)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        {isBusy ? <LoaderCircle size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        Delete
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function enhanceDraftHook(currentText: string): string {
  const cleaned = currentText.trim();
  if (!cleaned) {
    return "3 practical lessons from building real software workflows this week:\n\n1. Keep automation human-in-the-loop where judgment matters.\n2. Verify every integration end-to-end before scaling.\n3. Document decisions clearly for fast iteration.\n\nWhat part of your workflow are you refining right now?";
  }
  if (cleaned.toLowerCase().startsWith("hot take:") || cleaned.includes("\n\n")) {
    return `${cleaned}\n\nKey takeaway: consistency and clear review loops beat rushed automation every time.`;
  }
  return `Here is what stood out recently:\n\n${cleaned}\n\nWhat has worked best for your team lately?`;
}
