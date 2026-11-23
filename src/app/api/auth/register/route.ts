import { NextResponse } from "next/server";
const backendUrl = process.env.LARAVEL_API_URL ?? "http://127.0.0.1:8000";
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const upstream = await fetch(`${backendUrl}/api/v1/auth/register`, { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(payload), cache: "no-store" });
    const result = await upstream.json();
    if (upstream.status >= 500) return NextResponse.json({ message: "Business Portal API is running, but the database is not ready. Please check the MySQL setup." }, { status: 503 });
    if (!upstream.ok) return NextResponse.json(result, { status: upstream.status });
    const token = result?.data?.token;
    if (typeof token !== "string" || !result?.data?.user) return NextResponse.json({ message: "The server returned an invalid registration response." }, { status: 502 });
    const response = NextResponse.json({ data: { user: result.data.user } }, { status: 201 });
    response.cookies.set("ubw_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
    return response;
  } catch { return NextResponse.json({ message: "Unable to reach the Business Portal API. Please try again." }, { status: 502 }); }
}
