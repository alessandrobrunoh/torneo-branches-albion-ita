import { randomBytes } from "node:crypto";
import { appendFile, stat } from "node:fs/promises";
import { initializeDatabase, getDatabaseConfig } from "../lib/db.js";
import { initializeAuth } from "../lib/auth.js";

const { url } = getDatabaseConfig();
if (!process.env.BETTER_AUTH_SECRET && url.startsWith("file:")) {
  const file = new URL("../.env.local",import.meta.url);
  const existing = await stat(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  if (existing && (existing.mode & 0o077)) {
    throw new Error("Proteggi .env.local con chmod 600 o imposta BETTER_AUTH_SECRET prima dell’inizializzazione.");
  }
  const secret = randomBytes(32).toString("base64url");
  await appendFile(file,`\nBETTER_AUTH_SECRET=${secret}\n`,{ mode: 0o600 });
  process.env.BETTER_AUTH_SECRET = secret;
}
if (!process.env.BETTER_AUTH_SECRET) throw new Error("Imposta BETTER_AUTH_SECRET prima dell’inizializzazione.");
await initializeDatabase();
await initializeAuth();
console.log(`Database ${url.startsWith("file:") ? "SQLite locale" : "Turso"} inizializzato.`);
