import { NextResponse } from "next/server";
export async function POST(req: Request) {
  const origin = process.env.APP_ORIGIN;
  if (!origin || req.headers.get("origin") !== origin)
    return new Response("Forbidden", { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 64)
    return new Response("Invalid", { status: 400 });
  const reader = req.body?.getReader();
  if (!reader) return new Response("Invalid", { status: 400 });
  let bytes = 0;
  const decoder = new TextDecoder();
  let form = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 64) {
      await reader.cancel();
      return new Response("Invalid", { status: 400 });
    }
    form += decoder.decode(value, { stream: true });
  }
  const value = new URLSearchParams(form + decoder.decode()).get("lang");
  const res = NextResponse.redirect(new URL("/", origin), 303);
  res.cookies.set("cf_lang", value === "id" ? "id" : "en", {
    path: "/",
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    httpOnly: true,
    maxAge: 31536000,
  });
  return res;
}
