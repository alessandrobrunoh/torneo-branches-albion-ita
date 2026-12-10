import { createClient } from "@libsql/client";
import { mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

export function getDatabaseConfig() {
  const production = process.env.NODE_ENV === "production";
  const url = process.env.TURSO_DATABASE_URL || (production ? undefined : "file:.data/crown-league.db");
  const authToken = process.env.TURSO_AUTH_TOKEN;
  if (!url || (url.startsWith("file:") ? production : !authToken)) {
    throw new Error("SQLite is development-only; Turso requires TURSO_DATABASE_URL and TURSO_AUTH_TOKEN");
  }
  return { url, authToken };
}

export function isDatabaseConfigured() {
  try { getDatabaseConfig(); return true; } catch { return false; }
}

let db;
export function getDb() {
  if (!isDatabaseConfigured()) throw new Error("Database is not configured");
  return (db ??= createClient(getDatabaseConfig()));
}

export async function initializeDatabase() {
  const { url } = getDatabaseConfig();
  if (url.startsWith("file:")) await mkdir(dirname(url.slice(5)), { recursive: true });
  const client = getDb();
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple(await readFile(new URL("../database/schema.sql", import.meta.url), "utf8"));
}
