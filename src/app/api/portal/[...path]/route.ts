import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const backendUrl = process.env.LARAVEL_API_URL ?? "http://127.0.0.1:8000";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: RouteContext): Promise<Response> {
  const token = (await cookies()).get("ubw_session")?.value;
  if (!token) {
    return NextResponse.json({ message: "Unauthenticated." }, { status: 401 });
  }

  const { path } = await context.params;
  if (!path.length) {
    return NextResponse.json({ message: "API route not found." }, { status: 404 });
  }

  const incomingUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (!["GET", "HEAD"].includes(request.method) && origin && origin !== incomingUrl.origin) {
    return NextResponse.json({ message: "Cross-origin request rejected." }, { status: 403 });
  }

  const upstreamUrl = `${backendUrl}/api/v1/${path.map((segment) => encodeURIComponent(segment)).join("/")}${incomingUrl.search}`;
  const headers = new Headers({
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  });

  const isBodyless = ["GET", "HEAD"].includes(request.method);
  const contentType = request.headers.get("content-type");
  const isMultipart = Boolean(contentType && contentType.toLowerCase().includes("multipart/form-data"));

  if (contentType && !isMultipart) {
    headers.set("Content-Type", contentType);
  }

  let body: BodyInit | undefined;
  if (!isBodyless) {
    if (isMultipart) {
      body = await request.formData();
    } else {
      body = await request.text();
    }
  }

  try {
    const upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ message: "Unable to reach the Business Portal API." }, { status: 502 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
