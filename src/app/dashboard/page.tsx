import DashboardClient from "./DashboardClient";

// Dashboard data loads after the authenticated workspace is mounted.
// This route is allowed to block instead of claiming instant navigation.
export const instant = false;

export default function DashboardPage() {
  return <DashboardClient />;
}
