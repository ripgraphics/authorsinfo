import { v } from "convex/values";
import {
  action,
  internalMutation,
  mutation,
  query,
} from "./_generated/server";
import { api, internal, components as c } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { getAuthUserId, setupConvexAuth } from "@convex-dev/auth/server";

/** Session configuration (mirrors the v2 defaults). */
const ACCESS_TOKEN_TTL_SECONDS = 60;
const SESSION_MAX_LIFETIME_SECONDS = 30 * 24 * 60 * 60; // 30 days
const REFRESH_INACTIVITY_TIMEOUT_SECONDS = SESSION_MAX_LIFETIME_SECONDS;

const core = setupConvexAuth({
  component: c.auth,
  usersTable: "users",
  accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
  refreshInactivityTimeoutSeconds: REFRESH_INACTIVITY_TIMEOUT_SECONDS,
  sessionMaxLifetimeSeconds: SESSION_MAX_LIFETIME_SECONDS,
});

// Re-export the core session functions so clients/proxy can reference them.
export const { signOut, refreshSession, isAuthenticated } = core;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type UserErrorCode =
  | "INVALID_EMAIL"
  | "EMAIL_TAKEN"
  | "USER_NOT_FOUND"
  | "INVALID_CREDENTIALS"
  | "PASSWORD_TOO_SHORT"
  | "PASSWORD_TOO_LONG"
  | "PASSWORD_HAS_SURROUNDING_WHITESPACE"
  | "RATE_LIMITED";

function userError(code: UserErrorCode, extra?: Record<string, unknown>) {
  return {
    status: "error" as const,
    userError: { error: code, ...extra },
  };
}

const tokensValidator = v.object({
  accessToken: v.string(),
  refreshToken: v.string(),
  refreshTokenExpiresAt: v.number(),
  userId: v.string(),
});

const resultValidator = v.union(
  v.object({ status: v.literal("complete"), tokens: tokensValidator }),
  v.object({ status: v.literal("error"), userError: v.any() })
);

const usernameResultValidator = v.union(
  v.object({ status: v.literal("complete"), tokens: tokensValidator }),
  v.object({
    status: v.literal("error"),
    userError: v.union(
      v.object({ error: v.literal("INVALID_CREDENTIALS") }),
      v.object({ error: v.literal("USER_NOT_FOUND") }),
      v.object({ error: v.literal("RATE_LIMITED"), retryAfterMs: v.number() }),
      v.object({ error: v.literal("PASSWORD_TOO_SHORT"), minimumLength: v.number() }),
      v.object({ error: v.literal("PASSWORD_TOO_LONG"), maximumLength: v.number() }),
      v.object({ error: v.literal("PASSWORD_HAS_SURROUNDING_WHITESPACE") }),
    ),
  }),
);

/**
 * Sign in with email + password. The email address is the "username" stored in
 * the authUsername component; the hash lives in the authPassword component.
 */
export const signIn = mutation({
  args: { email: v.string(), password: v.string() },
  returns: resultValidator,
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return userError("INVALID_EMAIL");
    }

    const userId = await ctx.runQuery(c.authUsername.public.getUserIdByUsername, {
      username: email,
    });
    if (userId === null) {
      return { status: "error" as const, userError: { error: "USER_NOT_FOUND" as const } };
    }

    const verify = await ctx.runMutation(
      c.authPassword.public.verifyPassword,
      { userId, password: args.password }
    );
    if (!verify.success) {
      return { status: "error" as const, userError: verify.userError };
    }

    const tokens = await ctx.runMutation(
      c.auth.public._internal_dangerous_signIn,
      {
        accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
        claims: { method: "emailPassword", profile: {} },
        componentPath: "authPassword",
        refreshInactivityTimeoutSeconds: REFRESH_INACTIVITY_TIMEOUT_SECONDS,
        sessionMaxLifetimeSeconds: SESSION_MAX_LIFETIME_SECONDS,
        userId,
      }
    );
    return { status: "complete" as const, tokens };
  },
});

export const signInWithUsernamePassword = mutation({
  args: { username: v.string(), password: v.string() },
  returns: usernameResultValidator,
  handler: async (ctx, args) => {
    const email = args.username.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return { status: "error" as const, userError: { error: "INVALID_CREDENTIALS" as const } };
    }

    const userId = await ctx.runQuery(c.authUsername.public.getUserIdByUsername, {
      username: email,
    });
    if (userId === null) {
      return { status: "error" as const, userError: { error: "USER_NOT_FOUND" as const } };
    }

    const verify = await ctx.runMutation(
      c.authPassword.public.verifyPassword,
      { userId, password: args.password }
    );
    if (!verify.success) {
      return { status: "error" as const, userError: { error: "INVALID_CREDENTIALS" as const } };
    }

    const tokens = await ctx.runMutation(
      c.auth.public._internal_dangerous_signIn,
      {
        accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
        claims: { method: "emailPassword", profile: {} },
        componentPath: "authPassword",
        refreshInactivityTimeoutSeconds: REFRESH_INACTIVITY_TIMEOUT_SECONDS,
        sessionMaxLifetimeSeconds: SESSION_MAX_LIFETIME_SECONDS,
        userId,
      }
    );
    return { status: "complete" as const, tokens };
  },
});

/**
 * Create an account (email + password). Creates the app `users` row, then the
 * username + password records in the auth components, then issues a session.
 */
export const signUp = mutation({
  args: {
    email: v.string(),
    password: v.string(),
    name: v.optional(v.string()),
  },
  returns: resultValidator,
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return userError("INVALID_EMAIL");
    }

    const pw = args.password;
    const pwLen = [...pw].length;
    if (pwLen < 8) {
      return userError("PASSWORD_TOO_SHORT", { minimumLength: 8 });
    }
    if (pwLen > 100) {
      return userError("PASSWORD_TOO_LONG", { maximumLength: 100 });
    }
    if (/^\s|\s$/u.test(pw)) {
      return userError("PASSWORD_HAS_SURROUNDING_WHITESPACE");
    }

    // Reject taken emails (in either store).
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (existing) {
      return userError("EMAIL_TAKEN");
    }
    const takenUsername = await ctx.runQuery(
      c.authUsername.public.getUserIdByUsername,
      { username: email }
    );
    if (takenUsername !== null) {
      return userError("EMAIL_TAKEN");
    }

    const now = Date.now();
    // name is v.optional (absent or string); only include it when present.
    const userId = await ctx.db.insert(
      "users",
      args.name
        ? { email, name: args.name, createdAt: now, updatedAt: now }
        : { email, createdAt: now, updatedAt: now }
    );

    const uname = await ctx.runMutation(
      c.authUsername.public.setUsername,
      { userId, username: email }
    );
    if (!uname.success) {
      throw new Error("Unexpected username error: " + uname.userError.error);
    }
    const pwr = await ctx.runMutation(
      c.authPassword.public._internal_dangerous_setPassword,
      { userId, password: pw, minimumLength: 8 }
    );
    if (!pwr.success) {
      throw new Error("Unexpected password error: " + pwr.userError.error);
    }

    // We already created the user; mint the session via the sign-in path
    // (which records + issues a session without running a create callback).
    const tokens = await ctx.runMutation(
      c.auth.public._internal_dangerous_signIn,
      {
        accessTokenTtlSeconds: ACCESS_TOKEN_TTL_SECONDS,
        claims: { method: "emailPassword", profile: {} },
        componentPath: "authPassword",
        refreshInactivityTimeoutSeconds: REFRESH_INACTIVITY_TIMEOUT_SECONDS,
        sessionMaxLifetimeSeconds: SESSION_MAX_LIFETIME_SECONDS,
        userId,
      }
    );
    return { status: "complete" as const, tokens };
  },
});

/**
 * The app user the caller is signed in as, or null when signed out.
 * Safe to use from client components and server routes.
 */
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId: Id<"users"> | null = await getAuthUserId(ctx, c.auth);
    if (userId === null) {
      return null;
    }
    const user = await ctx.db.get("users", userId);
    if (!user) {
      return null;
    }
    const supabaseId = user.supabaseId ?? null;
    const profile =
      (await ctx.db
        .query("profiles")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first()) ??
      (supabaseId
        ? await ctx.db
            .query("profiles")
            .withIndex("by_user", (q) => q.eq("userId", supabaseId))
            .first()
        : undefined);
    return {
      // Convex auth identity.
      userId,
      // Imported data + legacy app FKs use the Supabase UUID.
      supabaseId,
      email: user.email,
      name: user.name ?? null,
      // Role from Convex users table (backfilled from profiles import).
      role: (user as { role?: string }).role ?? "user",
      permalink: null,
      avatar_url:
        (profile as { avatarImage?: string | null } | null)?.avatarImage ??
        (user.avatarId ?? null),
      profile: profile ?? null,
    };
  },
});

/**
 * TEMPORARY seeding helper — run once, then delete it and `seedUserCredentials`.
 *
 * Migrates every existing user's credentials into the auth components so they
 * can sign in with their email + a shared password (the current Supabase
 * default for this project is `password123`).
 *
 * From the CLI:
 *   npx convex run auth:seedUserCredentials
 *   npx convex run auth:seedUserCredentials '{"password":"password123"}'
 */
export const seedUserCredentials = action({
  args: { password: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const password = args.password ?? "password123";
    const users = await ctx.runQuery(api.queries.users.listUsers, {});
    const results: { email: string; ok: boolean; reason?: string }[] = [];
    for (const u of users) {
      if (!u.email) {
        results.push({ email: u.name ?? "(no email)", ok: false, reason: "no email" });
        continue;
      }
      try {
        await ctx.runMutation(internal.auth.setSeedCredentials, {
          userId: u._id,
          email: u.email,
          password,
        });
        results.push({ email: u.email, ok: true });
      } catch (e) {
        results.push({ email: u.email, ok: false, reason: String(e) });
      }
    }
    return {
      total: results.length,
      seeded: results.filter((r) => r.ok).length,
      failures: results.filter((r) => !r.ok),
    };
  },
});

/** One user: store the email as the username + the password hash. Idempotent. */
export const setSeedCredentials = internalMutation({
  args: {
    userId: v.id("users"),
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, args) => {
    const uname = await ctx.runMutation(
      c.authUsername.public.setUsername,
      { userId: args.userId, username: args.email.toLowerCase() }
    );
    if (!uname.success) {
      throw new Error("username: " + uname.userError.error);
    }
    const pw = await ctx.runMutation(
      c.authPassword.public._internal_dangerous_setPassword,
      { userId: args.userId, password: args.password, minimumLength: 8 }
    );
    if (!pw.success) {
      throw new Error("password: " + pw.userError.error);
    }
  },
});
