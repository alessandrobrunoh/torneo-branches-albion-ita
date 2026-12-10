import { stdin, stdout } from "node:process";
import { createTournamentAccount } from "../lib/auth.js";

const email = process.env.AUTH_ADMIN_EMAIL || process.argv[2];
const suppliedPassword = process.env.AUTH_ADMIN_PASSWORD;

if (!email) {
  console.error("Usage: AUTH_ADMIN_EMAIL=... [AUTH_ADMIN_PASSWORD=...] npm run auth:admin");
  process.exitCode = 1;
} else {
  let password = suppliedPassword;
  if (!password) {
    if (!stdin.isTTY) {
      console.error("Set AUTH_ADMIN_PASSWORD or run this command in an interactive terminal.");
      process.exitCode = 1;
    } else {
      stdout.write("Scegli una password (12–128 caratteri; non verrà mostrata): ");
      stdin.setRawMode(true);
      stdin.resume();
      password = await new Promise((resolve) => {
        let value = "";
        const onData = (chunk) => {
          for (const char of chunk.toString()) {
            if (char === "\u0003") {
              stdin.setRawMode(false);
              stdin.pause();
              stdout.write("\n");
              process.exit(130);
            }
            if (char === "\r" || char === "\n") {
              stdin.off("data", onData);
              stdin.setRawMode(false);
              stdin.pause();
              stdout.write("\n");
              resolve(value);
            } else if (char === "\u007f") {
              value = value.slice(0, -1);
            } else {
              value += char;
            }
          }
        };
        stdin.on("data", onData);
      });
    }
  }

  if (password !== undefined) {
    try {
      const account = await createTournamentAccount({
        email,
        password,
        role: "organizer",
        teamId: null,
      });
      console.log(`Created organizer account for ${account.email} (${account.id}).`);
    } catch (error) {
      console.error(`Could not create organizer account: ${error.message}`);
      process.exitCode = 1;
    } finally {
      password = undefined;
    }
  }
}
