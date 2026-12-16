import { createClient, type Session } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  request,
  site,
  safeUrl,
  validSlug,
  ApiError,
  base,
  demo,
} from "@/lib/integration/api";
import type {
  SavedEditionResponse,
  UserPreference,
} from "@/lib/integration/contracts";

function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(req: Request) {
  const allowed = site || new URL(req.url).origin;
  if (
    req.headers.get("origin") !== allowed ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return reply({}, 403);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key =
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (demo || !url || !key || !safeUrl(url) || !safeUrl(base))
    return reply({}, 503);
  const { auth } = createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  const jar = await cookies();
  const cookie = {
    httpOnly: true,
    secure: allowed.startsWith("https:"),
    sameSite: "lax" as const,
    path: "/api/reader",
  };
  function store(s: Session) {
    jar.set("not_access", s.access_token, {
      ...cookie,
      maxAge: Math.max(1, s.expires_in - 60),
    });
    jar.set("not_refresh", s.refresh_token, { ...cookie, maxAge: 604800 });
  }
  function clear() {
    for (const name of ["not_access", "not_refresh"])
      jar.set(name, "", { ...cookie, maxAge: 0 });
  }
  try {
    const {
      action,
      email,
      password,
      code,
      ids,
      id,
      name,
      preferences,
      path,
      payload,
    } = await req.json();
    let token = jar.get("not_access")?.value;
    const refresh = jar.get("not_refresh")?.value;
    if (action === "logout") {
      clear();
      if (refresh && !token) {
        const { data } = await auth.refreshSession({ refresh_token: refresh });
        if (data.session) await auth.signOut({ scope: "local" });
      }
      if (token && refresh) {
        const session = await auth.setSession({
          access_token: token,
          refresh_token: refresh,
        });
        if (!session.error) await auth.signOut({ scope: "local" });
      }
      return reply({ signedOut: true });
    }
    if (action === "recover") {
      const { error } = await auth.resetPasswordForEmail(email);
      return reply({}, error ? 400 : 200);
    }
    if (action === "reset") {
      const { error } = await auth.verifyOtp({
        type: "recovery",
        email,
        token: code,
      });
      if (error) return reply({}, 401);
      const update = await auth.updateUser({ password });
      await auth.signOut({ scope: "local" });
      clear();
      return reply({}, update.error ? 400 : 200);
    }
    if (action === "login" || action === "signup") {
      const credentials = { email: String(email), password: String(password) };
      const { data, error } =
        action === "login"
          ? await auth.signInWithPassword(credentials)
          : await auth.signUp(credentials);
      if (error) return reply({}, 401);
      if (!data.session) return reply({ confirm: true });
      store(data.session);
      token = data.session.access_token;
    }
    if (!token && refresh) {
      const { data, error } = await auth.refreshSession({
        refresh_token: refresh,
      });
      if (error || !data.session) {
        clear();
        return reply({}, 401);
      }
      store(data.session);
      token = data.session.access_token;
    }
    if (action === "personalize") {
      if (path === "/feed/interpret" && typeof payload?.prompt === "string")
        return reply(
          await request("/feed/interpret", {
            token,
            body: { prompt: payload.prompt, limit: 12 },
            signal: req.signal,
            timeout: 30000,
          }),
        );
      if (
        typeof path === "string" &&
        path.startsWith("/feed?") &&
        path.length < 2048
      )
        return reply(await request(path, { token, signal: req.signal }));
      return reply({}, 400);
    }
    if (!token) return reply({}, 401);
    if (
      action === "save" &&
      Array.isArray(ids) &&
      ids.length &&
      ids.every(validSlug) &&
      typeof name === "string"
    ) {
      return reply(
        await request("/saved", {
          token,
          body: { name, story_ids: [...new Set(ids)] },
        }),
      );
    }
    if (action === "delete" && validSlug(id))
      return reply(
        (await request("/saved/" + id, { token, method: "DELETE" })) ?? {},
      );
    if (action === "preferences" && preferences)
      return reply(
        await request("/preferences", {
          token,
          method: "PUT",
          body: preferences,
        }),
      );
    if (action === "clearHistory")
      return reply(
        await request("/preferences/history", { token, method: "DELETE" }),
      );
    if (!["login", "signup", "session"].includes(action)) return reply({}, 400);
    const user = await request<{ id: string; email?: string }>("/auth/me", {
      token,
    });
    const [prefs, saved] = await Promise.all([
      request<UserPreference>("/preferences", { token }),
      request<SavedEditionResponse[]>("/saved", { token }),
    ]);
    return reply({ id: user.id, email: user.email, preferences: prefs, saved });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) clear();
    return reply({}, e instanceof ApiError && e.status >= 400 ? e.status : 503);
  }
}
