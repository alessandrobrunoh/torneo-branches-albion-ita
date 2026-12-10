import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { isDatabaseConfigured } from "./db.js";
import { getViewer as readViewer } from "./auth.js";
import { readTournament } from "./tournament-store.js";

export const tournamentConfigured = isDatabaseConfigured;

// Tournament data changes at runtime, so pages that read it must render per
// request instead of freezing the database contents at build time.
export const getTournament = cache(async () => {
  await connection();
  if (!tournamentConfigured()) return { teams: [], matches: [], configured: false };
  try {
    return { ...await readTournament(), configured: true };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to read tournament data", error.code ?? error.name);
    return { teams: [], matches: [], configured: true, error: "Dati del torneo non disponibili." };
  }
});

export const getViewer = cache(async () => {
  await connection();
  if (!tournamentConfigured()) return null;
  try {
    return await readViewer();
  } catch (error) {
    // headers() signals request-time rendering by throwing; let Next see it.
    unstable_rethrow(error);
    console.error("Unable to read tournament session", error.code ?? error.name);
    return null;
  }
});
