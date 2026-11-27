"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Film,
  History,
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

type LinkedInAccount = {
  id: number;
  provider?: string;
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

type PostMediaItem = {
  kind: "image" | "video";
  name: string;
  mime_type?: string;
  size_bytes?: number;
  storage_path?: string;
  url?: string;
  transient_only?: boolean;
};

type LinkedInPost = {
  id: number;
  provider: string;
  connected_account_id: number | null;
  content: string;
  media?: PostMediaItem[];
  status: "draft" | "scheduled" | "publishing" | "published" | "failed" | "cancelled" | string;
  scheduled_for: string | null;
  published_at: string | null;
  provider_post_id: string | null;
  error_message: string | null;
  created_at: string | null;
  updated_at: string | null;
};

type ApiResult<T> = {
  message?: string;
  data?: T;
  meta?: {
    scope?: string;
    limit?: number;
    total?: number;
    has_more?: boolean;
    next_before_id?: number | null;
  };
};

type AttachedMedia = {
  kind: "image" | "video";
  fileName: string;
  sizeBytes: number;
  mimeType: string;
  previewUrl: string;
  file?: File;
  storagePath?: string;
  skipDbSave?: boolean;
};

const TARGET_CHANNELS = [
  { id: "linkedin", label: "LinkedIn" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "x", label: "X (Twitter)" },
] as const;

const MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024;
const MAX_POST_WITH_MEDIA_BYTES = 15 * 1024 * 1024;
const DIRECT_PUBLISH_ONLY_BYTES = 10 * 1024 * 1024;
const HISTORY_PAGE_SIZE = 10;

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
  if (!bytes || bytes <= 0) return "Saved media";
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

export default function LinkedInPostsStudio() {
  const [connection, setConnection] = useState<ConnectionResponse | null>(null);
  const [queuePosts, setQueuePosts] = useState<LinkedInPost[]>([]);
  const [historyPosts, setHistoryPosts] = useState<LinkedInPost[]>([]);
  const [loadingConnection, setLoadingConnection] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [historyNextBeforeId, setHistoryNextBeforeId] = useState<number | null>(null);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [loadedQueueFilter, setLoadedQueueFilter] = useState<string | null>(null);
  const [loadedHistoryFilter, setLoadedHistoryFilter] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"draft" | "schedule" | "publish_now" | null>(null);
  const [busyPostId, setBusyPostId] = useState<number | null>(null);
  const [editingPostId, setEditingPostId] = useState<number | null>(null);
  const [content, setContent] = useState("");
  const [media, setMedia] = useState<AttachedMedia | null>(null);
  const [selectedTargets, setSelectedTargets] = useState<string[]>(["linkedin"]);
  const [scheduledFor, setScheduledFor] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 60 * 60 * 1000)),
  );
  const [modalScheduledFor, setModalScheduledFor] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 60 * 60 * 1000)),
  );
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [pendingPublishPostId, setPendingPublishPostId] = useState<number | null>(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [queueStatusFilter, setQueueStatusFilter] = useState("all");
  const [historyStatusFilter, setHistoryStatusFilter] = useState("all");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const historySentinelRef = useRef<HTMLDivElement | null>(null);
  const historyScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const loadingMoreHistoryRef = useRef(false);

  useEffect(() => {
    let active = true;
    async function loadConnection() {
      setLoadingConnection(true);
      try {
        const response = await fetch("/api/portal/integrations/linkedin", { cache: "no-store" });
        const result = await readJson<ConnectionResponse>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to load connected apps.");
        }
        if (active && result.data) {
          setConnection(result.data);
          const hasLinkedIn = Boolean(result.data.accounts?.[0]);
          if (hasLinkedIn) {
            setSelectedTargets((prev) => (prev.length === 0 ? ["linkedin"] : prev));
          }
        }
      } catch (reason) {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Unable to load connected apps.");
        }
      } finally {
        if (active) {
          setLoadingConnection(false);
        }
      }
    }
    void loadConnection();
    return () => {
      active = false;
    };
  }, []);

  const loadQueuePosts = useCallback(async (filterValue = queueStatusFilter) => {
    setLoadingQueue(true);
    try {
      const params = new URLSearchParams({
        scope: "queue",
        limit: "50",
      });
      if (filterValue !== "all") {
        params.set("status", filterValue);
      }
      const response = await fetch(`/api/portal/integrations/linkedin/posts?${params.toString()}`, {
        cache: "no-store",
      });
      const result = await readJson<LinkedInPost[]>(response);
      if (!response.ok) {
        throw new Error(result.message ?? "Unable to load posts queue.");
      }
      setQueuePosts(Array.isArray(result.data) ? result.data : []);
      setLoadedQueueFilter(filterValue);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load posts queue.");
    } finally {
      setLoadingQueue(false);
    }
  }, [queueStatusFilter]);

  const loadHistoryPosts = useCallback(
    async (
      filterValue = historyStatusFilter,
      options?: { append?: boolean; beforeId?: number | null },
    ) => {
      const isAppend = Boolean(options?.append);
      const beforeId = options?.beforeId ?? null;

      if (isAppend) {
        if (loadingMoreHistoryRef.current) return;
        loadingMoreHistoryRef.current = true;
        setLoadingMoreHistory(true);
      } else {
        setLoadingHistory(true);
      }

      try {
        const params = new URLSearchParams({
          scope: "history",
          limit: String(HISTORY_PAGE_SIZE),
        });
        if (filterValue !== "all") {
          params.set("status", filterValue);
        }
        if (isAppend && beforeId !== null && beforeId > 0) {
          params.set("before_id", String(beforeId));
        }

        const response = await fetch(`/api/portal/integrations/linkedin/posts?${params.toString()}`, {
          cache: "no-store",
        });
        const result = await readJson<LinkedInPost[]>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to load posts history.");
        }

        const incoming = Array.isArray(result.data) ? result.data : [];
        setHistoryPosts((prev) => {
          if (!isAppend) return incoming;
          const seenIds = new Set(prev.map((item) => item.id));
          const merged = [...prev];
          for (const item of incoming) {
            if (!seenIds.has(item.id)) {
              seenIds.add(item.id);
              merged.push(item);
            }
          }
          return merged;
        });

        setHistoryHasMore(Boolean(result.meta?.has_more));
        setHistoryNextBeforeId(
          typeof result.meta?.next_before_id === "number" ? result.meta.next_before_id : null,
        );
        if (typeof result.meta?.total === "number") {
          setHistoryTotal(result.meta.total);
        }
        setLoadedHistoryFilter(filterValue);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to load posts history.");
      } finally {
        if (isAppend) {
          loadingMoreHistoryRef.current = false;
          setLoadingMoreHistory(false);
        } else {
          setLoadingHistory(false);
        }
      }
    },
    [historyStatusFilter],
  );

  const refreshAllSections = useCallback(async () => {
    await Promise.all([loadQueuePosts(queueStatusFilter), loadHistoryPosts(historyStatusFilter)]);
  }, [historyStatusFilter, loadHistoryPosts, loadQueuePosts, queueStatusFilter]);

  useEffect(() => {
    if (loadedQueueFilter !== queueStatusFilter) {
      void loadQueuePosts(queueStatusFilter);
    }
  }, [loadedQueueFilter, loadQueuePosts, queueStatusFilter]);

  useEffect(() => {
    if (loadedHistoryFilter !== historyStatusFilter) {
      void loadHistoryPosts(historyStatusFilter);
    }
  }, [historyStatusFilter, loadHistoryPosts, loadedHistoryFilter]);

  const loadMoreHistory = useCallback(() => {
    if (
      loadingHistory ||
      loadingMoreHistoryRef.current ||
      !historyHasMore ||
      historyNextBeforeId === null
    ) {
      return;
    }
    void loadHistoryPosts(historyStatusFilter, {
      append: true,
      beforeId: historyNextBeforeId,
    });
  }, [
    historyHasMore,
    historyNextBeforeId,
    historyStatusFilter,
    loadHistoryPosts,
    loadingHistory,
  ]);

  useEffect(() => {
    const sentinel = historySentinelRef.current;
    const container = historyScrollContainerRef.current;
    if (!sentinel || !historyHasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMoreHistory();
        }
      },
      {
        root: container,
        rootMargin: "120px",
        threshold: 0.1,
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [historyHasMore, historyPosts.length, loadMoreHistory]);

  useEffect(() => {
    return () => {
      if (media?.previewUrl && media.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(media.previewUrl);
      }
    };
  }, [media]);

  const account = connection?.accounts?.[0] ?? null;
  const isConnected = Boolean(account);
  const canPublish = Boolean(connection?.capabilities?.publishing);
  const publishingReason = connection?.capabilities?.publishing_reason ?? null;

  const connectedProviderSet = new Set<string>();
  if (isConnected) {
    connectedProviderSet.add("linkedin");
  }
  for (const acc of connection?.accounts ?? []) {
    if (acc.provider && acc.status === "connected") {
      connectedProviderSet.add(acc.provider.toLowerCase());
    }
  }

  const selectedTargetLabels = TARGET_CHANNELS.filter(
    (channel) => connectedProviderSet.has(channel.id) && selectedTargets.includes(channel.id),
  ).map((channel) => channel.label);

  const isDirectPublishOnlyMedia = Boolean(media?.skipDbSave);

  function handleMediaSelect(kind: "image" | "video", file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_SINGLE_FILE_BYTES) {
      setError("Your file is beyond the 10 MB single-file size limit.");
      return;
    }
    const captionBytes = new TextEncoder().encode(content).length;
    if (file.size + captionBytes > MAX_POST_WITH_MEDIA_BYTES) {
      setError("Your file is beyond the 15 MB total post size limit (caption + media).");
      return;
    }
    if (media?.previewUrl && media.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(media.previewUrl);
    }
    const blobUrl = URL.createObjectURL(file);
    const skipDbSave = kind === "video" && file.size > DIRECT_PUBLISH_ONLY_BYTES;
    setMedia({
      kind,
      fileName: file.name,
      sizeBytes: file.size,
      mimeType: file.type || (kind === "video" ? "video/mp4" : "image/jpeg"),
      previewUrl: blobUrl,
      file,
      skipDbSave,
    });
    setError("");
    if (skipDbSave) {
      setNotice(
        "Large video preview ready — direct publish mode selected (will not be saved to database).",
      );
    }
  }

  function clearMedia() {
    if (media?.previewUrl && media.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(media.previewUrl);
    }
    setMedia(null);
  }

  function toggleTargetApp(channelId: string) {
    setSelectedTargets((prev) =>
      prev.includes(channelId) ? prev.filter((item) => item !== channelId) : [...prev, channelId],
    );
  }

  const charCount = content.length;
  const isOverLimit = charCount > 3000;

  function validateComposerBeforeAction(action: "draft" | "schedule" | "publish_now"): boolean {
    setError("");
    setNotice("");

    if (isDirectPublishOnlyMedia && action !== "publish_now") {
      setError(
        "Large videos in preview mode are direct-publish only and are not saved to draft or schedule.",
      );
      return false;
    }

    const trimmed = content.trim();
    const mediaBytes = media?.sizeBytes ?? 0;
    const totalPostBytes = new TextEncoder().encode(content).length + mediaBytes;
    if (mediaBytes > MAX_SINGLE_FILE_BYTES) {
      setError("Your file is beyond the 10 MB single-file size limit.");
      return false;
    }
    if (totalPostBytes > MAX_POST_WITH_MEDIA_BYTES) {
      setError("Your file is beyond the 15 MB total post size limit (caption + media).");
      return false;
    }
    if (!trimmed && !media) {
      setError("Please add a caption or attach an image/video first.");
      return false;
    }
    if (isOverLimit) {
      setError("Caption cannot exceed 3,000 characters.");
      return false;
    }
    if (action !== "draft" && selectedTargetLabels.length === 0) {
      setError("Select at least one connected app below before scheduling or publishing.");
      return false;
    }
    return true;
  }

  function buildCreateFormData(action: "draft" | "schedule" | "publish_now", scheduledIso?: string): FormData {
    const formData = new FormData();
    formData.append("content", content.trim());
    formData.append("action", action);
    if (scheduledIso) {
      formData.append("scheduled_for", scheduledIso);
    }
    if (media?.file) {
      formData.append("media_file", media.file);
      formData.append("media_kind", media.kind);
      if (media.skipDbSave) {
        formData.append("skip_db_media", "1");
      }
    }
    return formData;
  }

  function buildUpdateFormData(status: "draft" | "scheduled", scheduledIso?: string | null): FormData {
    const formData = new FormData();
    formData.append("content", content.trim());
    formData.append("status", status);
    if (status === "scheduled" && scheduledIso) {
      formData.append("scheduled_for", scheduledIso);
    } else if (!media?.file && !media?.storagePath) {
      formData.append("clear_media", "1");
    }
    if (media?.file) {
      formData.append("media_file", media.file);
      formData.append("media_kind", media.kind);
    }
    return formData;
  }

  function openPublishModal(existingPostId?: number) {
    if (typeof existingPostId === "number") {
      setError("");
      setNotice("");
      if (selectedTargetLabels.length === 0) {
        setError("Select at least one connected app below before publishing.");
        return;
      }
      setPendingPublishPostId(existingPostId);
      setPublishModalOpen(true);
      return;
    }

    if (!validateComposerBeforeAction("publish_now")) return;
    setPendingPublishPostId(null);
    setPublishModalOpen(true);
  }

  function openScheduleModal() {
    if (!validateComposerBeforeAction("schedule")) return;
    const minFuture = toDatetimeLocalValue(new Date(Date.now() + 60 * 1000));
    setModalScheduledFor(
      scheduledFor && scheduledFor > minFuture
        ? scheduledFor
        : toDatetimeLocalValue(new Date(Date.now() + 60 * 60 * 1000)),
    );
    setScheduleModalOpen(true);
  }

  async function executeDraftSave() {
    if (!validateComposerBeforeAction("draft")) return;

    setSubmitting("draft");
    try {
      if (editingPostId !== null) {
        const response = await fetch(`/api/portal/integrations/linkedin/posts/${editingPostId}`, {
          method: "POST",
          body: (() => {
            const fd = buildUpdateFormData("draft", null);
            fd.append("_method", "PATCH");
            return fd;
          })(),
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to save draft.");
        }
        setNotice(result.message ?? "Draft saved.");
        setEditingPostId(null);
        setContent("");
        clearMedia();
      } else {
        const response = await fetch("/api/portal/integrations/linkedin/posts", {
          method: "POST",
          body: buildCreateFormData("draft"),
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to save draft.");
        }
        setNotice(result.message ?? "Draft saved.");
        setContent("");
        clearMedia();
      }
      await refreshAllSections();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save draft.");
      await refreshAllSections();
    } finally {
      setSubmitting(null);
    }
  }

  async function confirmPublishNow() {
    setPublishModalOpen(false);
    setError("");
    setNotice("");

    if (pendingPublishPostId !== null) {
      const targetPostId = pendingPublishPostId;
      setPendingPublishPostId(null);
      setBusyPostId(targetPostId);
      try {
        const response = await fetch(`/api/portal/integrations/linkedin/posts/${targetPostId}/publish`, {
          method: "POST",
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to publish post.");
        }
        setNotice(result.message ?? "Post published.");
        await refreshAllSections();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Unable to publish post.");
        await refreshAllSections();
      } finally {
        setBusyPostId(null);
      }
      return;
    }

    if (!validateComposerBeforeAction("publish_now")) return;

    setSubmitting("publish_now");
    try {
      if (editingPostId !== null) {
        const fd = buildUpdateFormData("draft", null);
        fd.append("_method", "PATCH");
        const updateResponse = await fetch(`/api/portal/integrations/linkedin/posts/${editingPostId}`, {
          method: "POST",
          body: fd,
        });
        const updateResult = await readJson<LinkedInPost>(updateResponse);
        if (!updateResponse.ok) {
          throw new Error(updateResult.message ?? "Unable to update post before publishing.");
        }

        const publishResponse = await fetch(
          `/api/portal/integrations/linkedin/posts/${editingPostId}/publish`,
          { method: "POST" },
        );
        const publishResult = await readJson<LinkedInPost>(publishResponse);
        if (!publishResponse.ok) {
          throw new Error(publishResult.message ?? "Unable to publish post.");
        }
        setNotice(publishResult.message ?? "Post published.");
        setEditingPostId(null);
        setContent("");
        clearMedia();
      } else {
        const response = await fetch("/api/portal/integrations/linkedin/posts", {
          method: "POST",
          body: buildCreateFormData("publish_now"),
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to publish post.");
        }
        setNotice(result.message ?? "Post published.");
        setContent("");
        clearMedia();
      }
      await refreshAllSections();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to publish post.");
      await refreshAllSections();
    } finally {
      setSubmitting(null);
    }
  }

  async function confirmSchedulePost() {
    if (!modalScheduledFor) {
      setError("Please select a date and time to schedule the post.");
      return;
    }

    const parsedDate = new Date(modalScheduledFor);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.getTime() <= Date.now()) {
      setError("Please choose a future date and time in the modal.");
      return;
    }

    if (!validateComposerBeforeAction("schedule")) return;

    setScheduleModalOpen(false);
    setScheduledFor(modalScheduledFor);
    const scheduledIso = parsedDate.toISOString();

    setSubmitting("schedule");
    try {
      if (editingPostId !== null) {
        const fd = buildUpdateFormData("scheduled", scheduledIso);
        fd.append("_method", "PATCH");
        const response = await fetch(`/api/portal/integrations/linkedin/posts/${editingPostId}`, {
          method: "POST",
          body: fd,
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to schedule post.");
        }
        setNotice(result.message ?? "Post scheduled.");
        setEditingPostId(null);
        setContent("");
        clearMedia();
      } else {
        const response = await fetch("/api/portal/integrations/linkedin/posts", {
          method: "POST",
          body: buildCreateFormData("schedule", scheduledIso),
        });
        const result = await readJson<LinkedInPost>(response);
        if (!response.ok) {
          throw new Error(result.message ?? "Unable to schedule post.");
        }
        setNotice(result.message ?? "Post scheduled.");
        setContent("");
        clearMedia();
      }
      await refreshAllSections();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to schedule post.");
      await refreshAllSections();
    } finally {
      setSubmitting(null);
    }
  }

  async function handleCancelScheduled(postId: number) {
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
      if (!response.ok) {
        throw new Error(result.message ?? "Unable to cancel scheduled post.");
      }
      setNotice(result.message ?? "Scheduled post cancelled.");
      await refreshAllSections();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to cancel scheduled post.");
    } finally {
      setBusyPostId(null);
    }
  }

  async function handleDeletePost(postId: number) {
    if (!window.confirm("Delete this post?")) return;
    setBusyPostId(postId);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/portal/integrations/linkedin/posts/${postId}`, {
        method: "DELETE",
      });
      const result = await readJson<LinkedInPost>(response);
      if (!response.ok) {
        throw new Error(result.message ?? "Unable to delete post.");
      }
      if (editingPostId === postId) {
        setEditingPostId(null);
        setContent("");
        clearMedia();
      }
      setNotice(result.message ?? "Post deleted.");
      await refreshAllSections();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to delete post.");
    } finally {
      setBusyPostId(null);
    }
  }

  function startEditing(post: LinkedInPost) {
    setEditingPostId(post.id);
    setContent(post.content);

    if (media?.previewUrl && media.previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(media.previewUrl);
    }

    const firstMedia = Array.isArray(post.media) && post.media.length > 0 ? post.media[0] : null;
    if (firstMedia && (firstMedia.kind === "image" || firstMedia.kind === "video")) {
      setMedia({
        kind: firstMedia.kind,
        fileName: firstMedia.name || `${firstMedia.kind}-attachment`,
        sizeBytes: firstMedia.size_bytes ?? 0,
        mimeType: firstMedia.mime_type || (firstMedia.kind === "video" ? "video/mp4" : "image/jpeg"),
        previewUrl: firstMedia.url || "",
        storagePath: firstMedia.storage_path,
        skipDbSave: Boolean(firstMedia.transient_only),
      });
    } else {
      setMedia(null);
    }

    if (post.scheduled_for) {
      const dt = new Date(post.scheduled_for);
      if (!Number.isNaN(dt.getTime())) {
        const localValue = toDatetimeLocalValue(dt);
        setScheduledFor(localValue);
        setModalScheduledFor(localValue);
      }
    }

    setNotice(`Editing post #${post.id} — caption and media loaded at top.`);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleCancelComposer() {
    setEditingPostId(null);
    setContent("");
    clearMedia();
    setError("");
    setNotice("Composer cleared.");
  }

  return (
    <div className="mx-auto max-w-[1050px] space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Post Composer</h1>
          <p className="mt-1 text-xs text-slate-500">
            Add a caption, attach an image or video, choose connected apps, and publish, schedule, or save as draft.
          </p>
        </div>
        <Link
          href="/integrations"
          className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
        >
          Manage Connected Apps
        </Link>
      </section>

      {!loadingConnection && (!isConnected || !canPublish) && (
        <div
          role="note"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
        >
          {!isConnected
            ? "No connected social account found. Connect an account in Connected Apps to publish or schedule; drafts can still be saved."
            : publishingReason ??
              "LinkedIn publishing requires w_member_social permission. Reconnect LinkedIn after enabling Share on LinkedIn."}
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          {error}
        </div>
      )}

      {/* 1. Top: Caption + Image / Video + Live Preview */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="studio-caption" className="text-xs font-semibold text-slate-800">
            {editingPostId !== null ? `Edit Caption (#${editingPostId})` : "Caption"}
          </label>
          <button
            type="button"
            onClick={() => setContent((prev) => enhanceDraftHook(prev))}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-50"
          >
            <Sparkles size={13} />
            Refine Hook
          </button>
        </div>

        <textarea
          id="studio-caption"
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          maxLength={4000}
          placeholder="Write your caption here..."
          className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Review caption and media before saving, scheduling, or publishing.</span>
          <span className={isOverLimit ? "font-semibold text-rose-600" : ""}>{charCount} / 3000</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50">
            <ImagePlus size={14} className="text-indigo-600" />
            Add Image
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleMediaSelect("image", e.target.files?.[0])}
            />
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50">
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
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">{media.fileName}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {media.kind === "video" ? "Video preview" : "Image preview"} •{" "}
                  {formatFileSize(media.sizeBytes)}
                  {media.skipDbSave ? " • Direct publish only (not saved to DB)" : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={clearMedia}
                aria-label="Remove media"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
              >
                <X size={14} />
              </button>
            </div>

            {media.previewUrl ? (
              media.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={media.previewUrl}
                  alt={media.fileName}
                  className="max-h-72 w-full rounded-xl border border-slate-200 bg-white object-contain"
                />
              ) : (
                <video
                  src={media.previewUrl}
                  controls
                  className="max-h-72 w-full rounded-xl border border-slate-200 bg-slate-950"
                />
              )
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-xs text-slate-500">
                Attached {media.kind}: {media.fileName}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Below: Connected Apps Checkboxes + Publish / Schedule / Draft / Cancel */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
        <div>
          <p className="text-xs font-semibold text-slate-800">Connected Apps</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Select the connected apps where you want to post.
          </p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {TARGET_CHANNELS.map((channel) => {
              const connected = connectedProviderSet.has(channel.id);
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

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={submitting !== null || !isConnected || !canPublish || isOverLimit}
            onClick={() => openPublishModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting === "publish_now" ? (
              <LoaderCircle className="animate-spin" size={14} />
            ) : (
              <Send size={14} />
            )}
            Publish
          </button>

          <button
            type="button"
            disabled={submitting !== null || !isConnected || !canPublish || isOverLimit || isDirectPublishOnlyMedia}
            onClick={openScheduleModal}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting === "schedule" ? (
              <LoaderCircle className="animate-spin" size={14} />
            ) : (
              <CalendarClock size={14} />
            )}
            Schedule
          </button>

          <button
            type="button"
            disabled={submitting !== null || isOverLimit || isDirectPublishOnlyMedia}
            onClick={() => void executeDraftSave()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting === "draft" && <LoaderCircle className="animate-spin" size={14} />}
            {editingPostId !== null ? "Save Draft" : "Draft"}
          </button>

          <button
            type="button"
            onClick={handleCancelComposer}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
          >
            <X size={14} />
            Cancel
          </button>
        </div>
      </section>

      {/* Posts Queue (Drafts, Scheduled & Publishing) */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Posts Queue
            </h2>
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
              {queuePosts.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter queue posts by status"
              value={queueStatusFilter}
              onChange={(e) => {
                setError("");
                setQueueStatusFilter(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All queue statuses</option>
              <option value="draft">Draft</option>
              <option value="scheduled">Scheduled</option>
              <option value="publishing">Publishing</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setError("");
                void loadQueuePosts(queueStatusFilter);
              }}
              disabled={loadingQueue}
              aria-label="Refresh posts queue"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loadingQueue ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {loadingQueue ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
            <LoaderCircle className="animate-spin" size={15} />
            Loading queue…
          </div>
        ) : queuePosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
            No posts in queue.
          </div>
        ) : (
          <div className="space-y-3">
            {queuePosts.map((post) => {
              const isBusy = busyPostId === post.id;
              const canEdit =
                post.status === "draft" || post.status === "scheduled" || post.status === "failed";
              const postMedia = Array.isArray(post.media) && post.media.length > 0 ? post.media[0] : null;
              return (
                <article
                  key={post.id}
                  className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(post.status)}`}
                    >
                      {post.status === "published" && <CheckCircle2 size={12} />}
                      {(post.status === "scheduled" || post.status === "publishing") && (
                        <Clock size={12} />
                      )}
                      {post.status === "failed" && <XCircle size={12} />}
                      {post.status}
                    </span>
                    <span className="text-[11px] text-slate-400">#{post.id}</span>
                  </div>

                  {post.content && (
                    <p className="whitespace-pre-line break-words text-xs leading-relaxed text-slate-800">
                      {post.content}
                    </p>
                  )}

                  {postMedia && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                      <p className="text-[11px] font-semibold text-slate-700">
                        {postMedia.kind === "video" ? "Attached Video" : "Attached Image"}:{" "}
                        {postMedia.name}
                        {postMedia.transient_only ? " (not stored in DB)" : ""}
                      </p>
                      {postMedia.url ? (
                        postMedia.kind === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={postMedia.url}
                            alt={postMedia.name}
                            className="max-h-48 rounded-lg border border-slate-200 object-contain"
                          />
                        ) : (
                          <video
                            src={postMedia.url}
                            controls
                            className="max-h-48 rounded-lg border border-slate-200 bg-slate-950"
                          />
                        )
                      ) : null}
                    </div>
                  )}

                  <div className="space-y-1 text-[11px] text-slate-500">
                    {post.scheduled_for && <div>Scheduled: {formatDateTime(post.scheduled_for)}</div>}
                    {post.published_at && (
                      <div className="text-emerald-700">
                        Published: {formatDateTime(post.published_at)}
                        {post.provider_post_id ? ` (${post.provider_post_id})` : ""}
                      </div>
                    )}
                    {post.error_message && (
                      <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700">
                        {post.error_message}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canEdit && (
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
                        onClick={() => openPublishModal(post.id)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {isBusy ? "Working…" : "Publish"}
                      </button>
                    )}

                    {post.status === "scheduled" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleCancelScheduled(post.id)}
                        className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                      >
                        {isBusy ? "Working…" : "Cancel"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeletePost(post.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <LoaderCircle size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Posts History (Published, Failed & Cancelled — 10 per batch with Auto-Scroll) */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History size={14} className="text-slate-600" />
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Posts History
            </h2>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
              Showing {historyPosts.length}
              {historyTotal > 0 ? ` of ${historyTotal}` : ""}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter history posts by status"
              value={historyStatusFilter}
              onChange={(e) => {
                setError("");
                setHistoryHasMore(false);
                setHistoryNextBeforeId(null);
                setHistoryStatusFilter(e.target.value);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All history statuses</option>
              <option value="published">Published</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setError("");
                void loadHistoryPosts(historyStatusFilter);
              }}
              disabled={loadingHistory}
              aria-label="Refresh posts history"
              className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loadingHistory ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {loadingHistory ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-500">
            <LoaderCircle className="animate-spin" size={15} />
            Loading history…
          </div>
        ) : historyPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
            No history posts yet.
          </div>
        ) : (
          <div
            ref={historyScrollContainerRef}
            className="max-h-[540px] space-y-3 overflow-y-auto pr-1"
          >
            {historyPosts.map((post) => {
              const isBusy = busyPostId === post.id;
              const canEdit = post.status === "failed";
              const postMedia = Array.isArray(post.media) && post.media.length > 0 ? post.media[0] : null;
              return (
                <article
                  key={post.id}
                  className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/40 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(post.status)}`}
                    >
                      {post.status === "published" && <CheckCircle2 size={12} />}
                      {(post.status === "scheduled" || post.status === "publishing") && (
                        <Clock size={12} />
                      )}
                      {post.status === "failed" && <XCircle size={12} />}
                      {post.status}
                    </span>
                    <span className="text-[11px] text-slate-400">#{post.id}</span>
                  </div>

                  {post.content && (
                    <p className="whitespace-pre-line break-words text-xs leading-relaxed text-slate-800">
                      {post.content}
                    </p>
                  )}

                  {postMedia && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-2.5">
                      <p className="text-[11px] font-semibold text-slate-700">
                        {postMedia.kind === "video" ? "Attached Video" : "Attached Image"}:{" "}
                        {postMedia.name}
                        {postMedia.transient_only ? " (not stored in DB)" : ""}
                      </p>
                      {postMedia.url ? (
                        postMedia.kind === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={postMedia.url}
                            alt={postMedia.name}
                            className="max-h-48 rounded-lg border border-slate-200 object-contain"
                          />
                        ) : (
                          <video
                            src={postMedia.url}
                            controls
                            className="max-h-48 rounded-lg border border-slate-200 bg-slate-950"
                          />
                        )
                      ) : null}
                    </div>
                  )}

                  <div className="space-y-1 text-[11px] text-slate-500">
                    {post.scheduled_for && <div>Scheduled: {formatDateTime(post.scheduled_for)}</div>}
                    {post.published_at && (
                      <div className="text-emerald-700">
                        Published: {formatDateTime(post.published_at)}
                        {post.provider_post_id ? ` (${post.provider_post_id})` : ""}
                      </div>
                    )}
                    {post.error_message && (
                      <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700">
                        {post.error_message}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canEdit && (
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

                    {post.status === "failed" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openPublishModal(post.id)}
                        className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {isBusy ? "Working…" : "Publish"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeletePost(post.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <LoaderCircle size={12} className="animate-spin" />
                      ) : (
                        <Trash2 size={12} />
                      )}
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}

            <div
              ref={historySentinelRef}
              className="flex items-center justify-center py-2 text-[11px] text-slate-400"
            >
              {loadingMoreHistory ? (
                <span className="inline-flex items-center gap-1.5 text-slate-500">
                  <LoaderCircle className="animate-spin" size={13} />
                  Loading next 10 history posts…
                </span>
              ) : historyHasMore ? (
                <span>Scroll down to load more history…</span>
              ) : (
                <span>All history loaded</span>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 1. Publish Confirmation Modal */}
      {publishModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="publish-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="publish-modal-title" className="text-base font-bold text-slate-900">
                  Confirm Publish
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Are you sure you want to publish this post now to:{" "}
                  <span className="font-semibold text-slate-900">
                    {selectedTargetLabels.join(", ")}
                  </span>
                  ?
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPublishModalOpen(false);
                  setPendingPublishPostId(null);
                }}
                aria-label="Close publish confirmation"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPublishModalOpen(false);
                  setPendingPublishPostId(null);
                }}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmPublishNow()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Send size={13} />
                Yes, Publish
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Schedule Time Modal */}
      {scheduleModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="schedule-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="schedule-modal-title" className="text-base font-bold text-slate-900">
                  Schedule Post
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Choose date and time for{" "}
                  <span className="font-semibold text-slate-900">
                    {selectedTargetLabels.join(", ")}
                  </span>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                aria-label="Close schedule modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>

            <div>
              <label
                htmlFor="modal-schedule-datetime"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Date &amp; Time
              </label>
              <input
                id="modal-schedule-datetime"
                type="datetime-local"
                value={modalScheduledFor}
                min={toDatetimeLocalValue(new Date(Date.now() + 60 * 1000))}
                onChange={(e) => setModalScheduledFor(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmSchedulePost()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <CalendarClock size={13} />
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
