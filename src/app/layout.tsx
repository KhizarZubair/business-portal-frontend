import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist } from "next/font/google";
import "./ubw.css";
import { WorkspaceProvider } from "@/context/WorkspaceContext";
import WorkspaceShell from "@/components/shell/WorkspaceShell";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Universal Business Workspace",
  description: "UBW portal and extension co-pilot",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geist.variable} antialiased`}>
        <WorkspaceProvider>
          <Suspense fallback={<div className="min-h-screen bg-slate-50 p-8 text-sm text-slate-500">Loading workspace…</div>}>
            <WorkspaceShell>{children}</WorkspaceShell>
          </Suspense>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
