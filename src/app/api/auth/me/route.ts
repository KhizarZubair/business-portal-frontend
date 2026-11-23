import { cookies } from "next/headers";
import { NextResponse } from "next/server";
const backendUrl = process.env.LARAVEL_API_URL ?? "http://127.0.0.1:8000";
export async function GET() {
  const token = (await cookies()).get("ubw_session")?.value;
  if (!token) return NextResponse.json({ message: "Unauthenticated." }, { status: 401 });
  try {
    const upstream = await fetch(`${backendUrl}/api/v1/auth/me`, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store" });
    return new Response(await upstream.text(), { status: upstream.status, headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ message: "Unable to reach the Business Portal API." }, { status: 502 }); }
}
