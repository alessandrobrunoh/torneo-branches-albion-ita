import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createTournamentAccount, getAuth, initializeAuth } from "./auth.js";
import { getDb, initializeDatabase } from "./db.js";

test("Better Auth provisions a captain and rejects public sign-up", async t => {
  const dir = await mkdtemp(join(tmpdir(),"crown-auth-test-"));
  process.env.TURSO_DATABASE_URL = `file:${join(dir,"auth.db")}`;
  process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("base64url");
  process.env.BETTER_AUTH_URL = "http://127.0.0.1:3000";
  t.after(async () => {
    getDb().close();
    await rm(dir,{ recursive: true, force: true });
  });
  await initializeDatabase();
  await initializeAuth();
  const email = "captain@example.test";
  const password = randomBytes(18).toString("base64url");
  const account = await createTournamentAccount({ email,password,role: "captain",teamId: "team-1" });
  assert.equal(account.role,"captain");
  const auth = getAuth();
  const post = (path,body) => auth.handler(new Request(`${process.env.BETTER_AUTH_URL}/api/auth/${path}`,{
    method: "POST",
    headers: { "content-type": "application/json", origin: process.env.BETTER_AUTH_URL },
    body: JSON.stringify(body),
  }));
  const denied = await post("sign-up/email",{ email: "stranger@example.test",password,name: "Stranger" });
  assert.equal(denied.ok,false);
  const login = await post("sign-in/email",{ email,password });
  assert.equal(login.status,200,await login.clone().text());
  const cookie = login.headers.getSetCookie().map(item => item.split(";")[0]).join("; ");
  const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
  assert.equal(session.user.id,account.id);
  assert.equal(session.user.role,"captain");
  assert.equal(session.user.teamId,"team-1");
});
