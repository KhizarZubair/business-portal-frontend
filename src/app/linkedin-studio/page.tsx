import { redirect } from "next/navigation";

export const instant = false;

export default function LinkedInStudioPage() {
  redirect("/integrations/linkedin/studio");
}
