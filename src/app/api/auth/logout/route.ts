import { cookies } from "next/headers";
import { NextResponse } from "next/server";
const backendUrl = process.env.LARAVEL_API_URL ?? "http://127.0.0.1:8000";
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: "Cross-origin request rejected." }, { status: 403 });
  }
  const cookieStore = await cookies();
  const token = cookieStore.get("ubw_session")?.value;
  if (token) {
    try { await fetch(`${backendUrl}/api/v1/auth/logout`, { method: "POST", headers: { Accept: "application/json", Authorization: `Bearer ${token}` }, cache: "no-store" }); } catch { /* Clear the local cookie even if the API is unavailable. */ }
  }
  const response = NextResponse.json({ message: "Logged out." });
  response.cookies.set("ubw_session", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
