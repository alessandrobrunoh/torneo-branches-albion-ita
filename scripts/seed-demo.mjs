// Fills an empty local SQLite database with the guilds and schedule from the Pencil boards,
// so every screen can be checked against the design. Never runs against Turso.
import { getDatabaseConfig, initializeDatabase } from "../lib/db.js";
import { createMatch, createTeam, publishWinner, readTournament, reportWinner } from "../lib/tournament-store.js";

const { url } = getDatabaseConfig();
if (!url.startsWith("file:")) throw new Error("Il seed demo funziona solo con il database SQLite locale.");
await initializeDatabase();
if ((await readTournament()).teams.length) throw new Error("Il database contiene già delle squadre: seed annullato.");

const organizer = { id: "seed-demo", role: "organizer" };
const guilds = {
  W: ["Martlock Wolves", "#C84B3B"], R: ["Black Ravens", "#4F80C2"], L: ["Caerleon Lions", "#2A9D96"],
  B: ["Fort Sterling Bears", "#86A040"], F: ["Lymhurst Foxes", "#9469C0"],
};
const ids = {};
for (const [key, [name, color]] of Object.entries(guilds)) ids[key] = await createTeam(organizer, { name, color, captain: "" });

// [round, Rome date, home, away, winner]; round 4 second fight is still being played.
const schedule = [
  [1, "2026-12-01T21:00", "W", "R", "W"], [1, "2026-12-01T22:30", "L", "B", "B"],
  [2, "2026-12-04T21:00", "W", "L", "W"], [2, "2026-12-04T22:30", "R", "F", "R"],
  [3, "2026-12-07T21:00", "R", "B", "R"], [3, "2026-12-07T22:30", "W", "F", "F"],
  [4, "2026-12-10T20:00", "L", "F", "L"], [4, "2026-12-10T21:30", "W", "B", null],
  [5, "2026-12-13T21:00", "R", "L", null], [5, "2026-12-13T22:30", "F", "B", null],
];
for (const [round, date, home, away, winner] of schedule) {
  const scheduledAt = new Date(`${date}:00+01:00`).toISOString();
  const matchId = await createMatch(organizer, { round, homeId: ids[home], awayId: ids[away], scheduledAt });
  if (winner) await publishWinner(organizer, { matchId, winnerId: ids[winner] });
  else if (round === 4) await reportWinner({ id: "seed-captain", role: "captain", teamId: ids[home] }, { matchId, winnerId: ids[home] });
}
console.log("Seed demo: 5 gilde e 10 partite create nel database locale.");
