import { notFound } from "next/navigation";
import LinkedInIntegrationPanel from "@/components/integrations/LinkedInIntegrationPanel";

export const instant = false;

export default async function IntegrationDetailPage({ params }: { params: Promise<{ app: string }> }) {
  const { app } = await params;
  if (app !== "linkedin") notFound();
  return <LinkedInIntegrationPanel />;
}
