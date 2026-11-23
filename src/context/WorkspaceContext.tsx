"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type JobStage = "Saved" | "Reviewing" | "Applied" | "Interview" | "Won" | "Rejected";
export type LeadStage = "New Lead" | "Contacted" | "Proposal Sent" | "Negotiation" | "Won";

export type SavedJob = { id: number; role: string; company: string; location: string; platform: "LinkedIn" | "Upwork" | "Fiverr"; match: number; stage: JobStage };
export type Lead = { id: number; name: string; role: string; platform: "LinkedIn" | "Upwork" | "Fiverr"; budget: string; notes: string; stage: LeadStage; followUp: string };
export type Activity = { id: number; title: string; detail: string; time: string; tone: "indigo" | "emerald" | "amber" };
export type ScheduledPost = { id: number; status: "Scheduled" | "Published"; time: string; text: string };

type WorkspaceContextValue = {
  theme: "light" | "dark";
  toggleTheme: () => void;
  extensionOpen: boolean;
  setExtensionOpen: (open: boolean) => void;
  jobs: SavedJob[];
  leads: Lead[];
  posts: ScheduledPost[];
  activity: Activity[];
  toast: string;
  showToast: (message: string) => void;
  saveJob: () => void;
  updateJobStage: (id: number, stage: JobStage) => void;
  addLead: (lead: Omit<Lead, "id">) => void;
  queuePost: (text: string, time: string) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const initialJobs: SavedJob[] = [
  { id: 1, role: "Senior Laravel & Next.js Developer", company: "Acme Tech", location: "Remote", platform: "LinkedIn", match: 88, stage: "Reviewing" },
  { id: 2, role: "SaaS MVP Backend Architect", company: "US Client", location: "$4,000 Fixed", platform: "Upwork", match: 92, stage: "Applied" },
  { id: 3, role: "Chrome Extension + Web Dashboard", company: "FinTech Startup", location: "UK", platform: "LinkedIn", match: 79, stage: "Saved" },
];

const initialLeads: Lead[] = [
  { id: 1, name: "Marcus Vance", role: "Agency Founder", platform: "Fiverr", budget: "$1,200 Quoted", notes: "Custom REST API integration + admin panel.", stage: "Negotiation", followUp: "Today, 6:00 PM" },
  { id: 2, name: "Elena Rostova", role: "CTO", platform: "LinkedIn", budget: "$45/hr Retainer", notes: "Part-time Laravel & Next.js lead.", stage: "Contacted", followUp: "Nov 25" },
  { id: 3, name: "Sarah Jenkins", role: "SaaS Founder", platform: "Upwork", budget: "$3,500 Fixed", notes: "Waiting on technical call link.", stage: "Proposal Sent", followUp: "Tomorrow" },
];

const initialPosts: ScheduledPost[] = [
  { id: 1, status: "Scheduled", time: "Tomorrow 10:00 AM", text: "Why Laravel + Next.js is ideal for SaaS MVPs with background queues..." },
  { id: 2, status: "Published", time: "Nov 21", text: "5 lessons learned building Chrome Extensions with Manifest V3 and strict permissions." },
];

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [extensionOpen, setExtensionOpen] = useState(false);
  const [jobs, setJobs] = useState(initialJobs);
  const [leads, setLeads] = useState(initialLeads);
  const [posts, setPosts] = useState(initialPosts);
  const [activity, setActivity] = useState<Activity[]>([
    { id: 1, title: "Job Saved via Extension", detail: "Senior Laravel & Next.js Developer • CV Match: 88%", time: "Just now", tone: "indigo" },
    { id: 2, title: "Lead Captured", detail: "Sarah Jenkins — Upwork • Proposal Sent", time: "2h ago", tone: "emerald" },
    { id: 3, title: "Post Queued", detail: "Why Laravel + Next.js is ideal for SaaS MVPs", time: "5h ago", tone: "amber" },
  ]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  }

  function saveJob() {
    if (jobs.some((job) => job.id === 99)) {
      showToast("Already saved in the Portal Pipeline!");
      return;
    }
    setJobs((current) => [{ id: 99, role: "Lead Full Stack Engineer", company: "CloudScale Labs", location: "Remote • $55/hr", platform: "LinkedIn", match: 91, stage: "Saved" }, ...current]);
    setActivity((current) => [{ id: Date.now(), title: "New Job Captured", detail: "Lead Full Stack Engineer • CloudScale Labs • Match: 91%", time: "Just now", tone: "emerald" }, ...current]);
    showToast("Saved to Portal! Check the CV & Job Search pipeline.");
  }

  function updateJobStage(id: number, stage: JobStage) {
    setJobs((current) => current.map((job) => job.id === id ? { ...job, stage } : job));
  }

  function addLead(lead: Omit<Lead, "id">) {
    setLeads((current) => [{ ...lead, id: Date.now() }, ...current]);
    setActivity((current) => [{ id: Date.now(), title: "New Lead Added", detail: `${lead.name} — ${lead.platform} • ${lead.stage}`, time: "Just now", tone: "indigo" }, ...current]);
    showToast(`${lead.name} added to Mini-CRM!`);
  }

  function queuePost(text: string, time: string) {
    setPosts((current) => [{ id: Date.now(), status: "Scheduled", time, text }, ...current]);
    setActivity((current) => [{ id: Date.now(), title: "Post Queued", detail: text.slice(0, 72), time: "Just now", tone: "amber" }, ...current]);
    showToast("Post approved and queued in Laravel Scheduler!");
  }

  return <WorkspaceContext.Provider value={{ theme, toggleTheme: () => setTheme((value) => value === "light" ? "dark" : "light"), extensionOpen, setExtensionOpen, jobs, leads, posts, activity, toast, showToast, saveJob, updateJobStage, addLead, queuePost }}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return context;
}
