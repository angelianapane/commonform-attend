import { allowance } from "../../../lib/allowance";
import { erasure } from "../../../lib/privacy";
import {
  verificationPolicy,
  configureOffice,
  schedule,
  reviewEvidence,
} from "../../../lib/verification";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { Problem } from "../../../lib/core";
import {
  transaction,
  actorFor,
  limit,
  limitSession,
  digest,
} from "../../../lib/db";
import {
  register,
  login,
  activate,
  invite,
  editMember,
  setPolicy,
  addUnit,
  punch,
} from "../../../lib/service";
import { requestChange, decideChange, category } from "../../../lib/requests";
export const runtime = "nodejs";
async function fields(req: Request, maxBytes: number) {
  if (
    !req.headers
      .get("content-type")
      ?.split(";", 1)[0]
      .trim()
      .toLowerCase()
      .match(/^application\/x-www-form-urlencoded$/)
  )
    throw new Problem("invalid");
  const reader = req.body?.getReader();
  if (!reader) throw new Problem("invalid");
  let n = 0;
  const parts: Buffer[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > maxBytes) {
      await reader.cancel();
      throw new Problem("invalid");
    }
    parts.push(Buffer.from(value));
  }
  return Object.fromEntries(
    new URLSearchParams(Buffer.concat(parts).toString("utf8")),
  );
}
export async function POST(
  req: Request,
  { params }: { params: Promise<{ op: string }> },
) {
  const origin = process.env.APP_ORIGIN;
  if (!origin || req.headers.get("origin") !== origin)
    return new Response("Origin denied", { status: 403 });
  const secure = origin.startsWith("https://");
  const options = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
  const { op } = await params;
  const views: Record<string, string> = {
    verification: "settings",
    boundary: "settings",
    schedule: "settings",
    allowance: "people",
    review: "requests",
    erasure: "requests",
    invite: "people",
    member: "people",
    category: "settings",
    unit: "settings",
    policy: "settings",
    request: "requests",
    decide: "requests",
  };
  let path = views[op] ? "/?view=" + views[op] : "/";
  const jar = await cookies(),
    raw = jar.get("cf_session")?.value;
  try {
    const auth = ["login", "register", "activate"].includes(op);
    if (auth) path = op === "login" ? "/" : "/?screen=" + op;
    if (!auth && op !== "logout") await limitSession(raw, "write", 160);
    const f = await fields(req, op === "punch" ? 512000 : 8192);
    if (auth) {
      await limit("public-auth", 300);
      const principal = op === "activate" ? f.code : f.email;
      await limit(
        op + ":" + (principal ?? "").trim().toLowerCase().slice(0, 254),
        12,
      );
    }
    const result = await transaction(async (c) => {
      if (op === "login") return { session: await login(c, f) };
      if (op === "register") return { session: await register(c, f) };
      if (op === "activate") return { session: await activate(c, f) };
      if (op === "logout") {
        await c.query("SELECT set_config('attend.session',$1,true)", [
          digest(raw ?? ""),
        ]);
        await c.query("DELETE FROM session WHERE digest=$1", [
          digest(raw ?? ""),
        ]);
        return {};
      }
      const a = await actorFor(c, raw, true);
      if (!a) throw new Problem("credentials");
      switch (op) {
        case "allowance":
          await allowance(c, a, f);
          break;
        case "erasure":
          await erasure(c, a, f);
          break;
        case "verification":
          await verificationPolicy(c, a, f);
          break;
        case "boundary":
          await configureOffice(c, a, f);
          break;
        case "schedule":
          await schedule(c, a, f);
          break;
        case "review":
          await reviewEvidence(c, a, f);
          break;
        case "punch":
          await punch(c, a, f);
          break;
        case "policy":
          await setPolicy(c, a, f);
          break;
        case "category":
          await category(c, a, f);
          break;
        case "unit":
          await addUnit(c, a, f);
          break;
        case "invite":
          return { code: await invite(c, a, f) };
        case "member":
          await editMember(c, a, f);
          break;
        case "request":
          await requestChange(c, a, f);
          break;
        case "decide":
          await decideChange(c, a, f);
          break;
        default:
          throw new Problem("invalid");
      }
      return {};
    });
    if (auth || op === "logout") path = "/";
    const url = new URL(path, origin);
    if (op !== "logout") url.searchParams.set("ok", "1");
    const res = NextResponse.redirect(url, 303);
    res.cookies.delete("cf_invite");
    if (result.session)
      res.cookies.set("cf_session", result.session, {
        ...options,
        maxAge: 43200,
      });
    if (op === "logout") res.cookies.delete("cf_session");
    if (result.code)
      res.cookies.set("cf_invite", digest(raw!) + "." + result.code, {
        ...options,
        maxAge: 180,
      });
    return res;
  } catch (e) {
    const dbCode = (e as { code?: string }).code;
    const key =
      e instanceof Problem
        ? e.message
        : e instanceof z.ZodError
          ? "invalid"
          : dbCode === "23505"
            ? "conflict"
            : ["23503", "23514", "23P01"].includes(dbCode ?? "")
              ? "invalid"
              : "unavailable";
    if (key === "unavailable")
      console.error("Attendance action failed", {
        op,
        code: dbCode ?? "internal",
      });
    const url = new URL(path, origin);
    url.searchParams.set("error", key);
    return NextResponse.redirect(url, 303);
  }
}
