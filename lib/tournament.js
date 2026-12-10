import { cache } from "react";
import { isDatabaseConfigured } from "./db.js";
import { getViewer as readViewer } from "./auth.js";
import { readTournament } from "./tournament-store.js";

export const tournamentConfigured = isDatabaseConfigured;

export const getTournament = cache(async () => {
  if (!tournamentConfigured()) return { teams: [], matches: [], configured: false };
  try {
    return { ...await readTournament(), configured: true };
  } catch (error) {
    console.error("Unable to read tournament data", error.code ?? error.name);
    return { teams: [], matches: [], configured: true, error: "Dati del torneo non disponibili." };
  }
});

export const getViewer = cache(async () => {
  if (!tournamentConfigured()) return null;
  try {
    return await readViewer();
  } catch (error) {
    console.error("Unable to read tournament session", error.code ?? error.name);
    return null;
  }
});
