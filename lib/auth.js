import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { nextCookies } from "better-auth/next-js";
import { LibsqlDialect } from "@libsql/kysely-libsql";
import { Kysely } from "kysely";
import { headers } from "next/headers.js";
import { getDatabaseConfig } from "./db.js";

let authInstance;
let database;
let initialization;

function getAuthDatabase() {
  if (!database) {
    const { url, authToken } = getDatabaseConfig();
    database = new Kysely({
      dialect: new LibsqlDialect({ url, authToken }),
    });
  }
  return database;
}

export function getAuth() {
  if (!authInstance) {
    const secret = process.env.BETTER_AUTH_SECRET;
    const baseURL = process.env.BETTER_AUTH_URL;
    if (!secret || (!getDatabaseConfig().url.startsWith("file:") && !baseURL)) {
      throw new Error("Imposta BETTER_AUTH_SECRET e, per Turso, BETTER_AUTH_URL.");
    }
    authInstance = betterAuth({
      database: { db: getAuthDatabase(), type: "sqlite", transaction: true },
      secret,
      baseURL: baseURL || "http://127.0.0.1:3000",
      emailAndPassword: {
        enabled: true,
        disableSignUp: true,
      },
      user: {
        additionalFields: {
          role: { type: "string", required: true, input: false },
          teamId: { type: "string", required: false, input: false },
        },
      },
      trustedOrigins: process.env.BETTER_AUTH_TRUSTED_ORIGINS
        ? process.env.BETTER_AUTH_TRUSTED_ORIGINS.split(",").map((origin) => origin.trim())
        : undefined,
      plugins: [nextCookies()],
    });
  }
  return authInstance;
}

export async function initializeAuth() {
  if (!initialization) {
    initialization = (async () => {
      const { runMigrations } = await getMigrations(getAuth().options);
      await runMigrations();
    })().catch((error) => {
      initialization = undefined;
      throw error;
    });
  }
  return initialization;
}

export async function getViewer() {
  try {
    const session = await getAuth().api.getSession({ headers: await headers() });
    if (!session?.user) return null;
    return {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
      teamId: session.user.teamId || null,
    };
  } catch {
    return null;
  }
}

export async function createTournamentAccount({ email, password, role, teamId }) {
  if (!["organizer", "captain"].includes(role)) {
    throw new TypeError("role must be organizer or captain");
  }
  if (role === "captain" && !teamId) throw new TypeError("teamId is required for captain accounts");

  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
    throw new TypeError("Inserisci un indirizzo email valido.");
  }
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw new TypeError("La password deve avere da 12 a 128 caratteri.");
  }
  const instance = getAuth();
  const ctx = await instance.$context;
  const hashedPassword = await ctx.password.hash(password);
  const assignedTeam = role === "captain" ? teamId : null;
  return ctx.adapter.transaction(async adapter => {
    const now = new Date();
    const user = await adapter.create({
      model: "user",
      data: { email: normalizedEmail, name: normalizedEmail, emailVerified: false, role, teamId: assignedTeam, createdAt: now, updatedAt: now },
    });
    await adapter.create({
      model: "account",
      data: { userId: user.id, providerId: "credential", accountId: user.id, password: hashedPassword, createdAt: now, updatedAt: now },
    });
    return { id: user.id, email: user.email, role, teamId: assignedTeam };
  });
}
