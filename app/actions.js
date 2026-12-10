"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth, createTournamentAccount } from "../lib/auth.js";
import { getViewer, tournamentConfigured } from "../lib/tournament.js";
import * as store from "../lib/tournament-store.js";
import { getBattleSummary, normalizeRegion } from "../lib/albion.js";
import { romeLocalToDate } from "../lib/rome-time.js";

const value = (form, key) => String(form.get(key) ?? "").trim();
const password = form => String(form.get("password") ?? "");
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const fightPath = form => {
  const id = value(form,"match_id");
  return uuid.test(id) ? `/fights/${id}` : "/rounds";
};
const notice = (path,key,message) => redirect(`${path}?${key}=${encodeURIComponent(message)}`);
const fail = (path,message) => notice(path,"error",message);
const done = (path,message) => notice(path,"status",message);

async function viewerFor(path,role) {
  if (!tournamentConfigured()) fail(path,"Il database del torneo non è ancora configurato.");
  const viewer = await getViewer();
  if (viewer?.role !== role) fail("/login","Accedi con un account autorizzato.");
  return viewer;
}

async function write(path,role,operation,success,failure) {
  const viewer = await viewerFor(path,role);
  try {
    await operation(viewer);
  } catch {
    fail(path,failure);
  }
  done(path,success);
}

export async function login(form) {
  if (!tournamentConfigured()) fail("/login","Il database del torneo non è ancora configurato.");
  try {
    await getAuth().api.signInEmail({
      headers: await headers(), body: { email: value(form,"email"), password: password(form) },
    });
  } catch {
    fail("/login","Accesso non riuscito. Verifica email e password.");
  }
  redirect("/login");
}

export async function logout() {
  await getAuth().api.signOut({ headers: await headers() });
  redirect("/");
}

export async function createAccount(form) {
  const path = "/organizer";
  await viewerFor(path,"organizer");
  const role = value(form,"role");
  const teamId = value(form,"team_id");
  const email = value(form,"email");
  if (!["organizer","captain"].includes(role) || !email || password(form).length < 12 ||
      (role === "captain" && !uuid.test(teamId))) {
    fail(path,"Inserisci email, un ruolo valido e una password di almeno 12 caratteri.");
  }
  if (role === "captain" && !(await store.readTournament()).teams.some(team => team.id === teamId)) {
    fail(path,"Scegli una squadra del torneo.");
  }
  try {
    await createTournamentAccount({ email, password: password(form), role, teamId: role === "captain" ? teamId : null });
  } catch {
    fail(path,"Account non creato: verifica i dati e controlla che l’indirizzo non sia già in uso.");
  }
  done(path,"Account creato. Comunica le credenziali in privato.");
}

export async function createTeam(form) {
  return write("/organizer","organizer",viewer => store.createTeam(viewer,{
    name: value(form,"name"), color: value(form,"color"), captain: value(form,"captain"),
  }),"Squadra registrata.","Squadra non registrata: verifica il nome univoco e il limite di cinque squadre.");
}

export async function createMatch(form) {
  const scheduled = value(form,"scheduled_at");
  // The datetime-local field holds Italian wall-clock time.
  const date = scheduled ? romeLocalToDate(scheduled) : null;
  if (scheduled && !date) fail("/organizer","Data non valida.");
  return write("/organizer","organizer",viewer => store.createMatch(viewer,{
    round: Number(value(form,"round")), homeId: value(form,"home_id"),
    awayId: value(form,"away_id"), scheduledAt: date?.toISOString() ?? null,
  }),"Partita programmata.","Partita non creata: le squadre devono essere diverse, libere nel turno e non ancora abbinate.");
}

export async function addBoard(form) {
  const path = fightPath(form);
  const viewer = await viewerFor(path,"organizer");
  const boardId = value(form,"board_id");
  let region;
  try {
    region = normalizeRegion(value(form,"region"));
    await getBattleSummary(region,boardId);
  } catch {
    fail(path,"Board non verificabile: controlla ID e regione, oppure riprova fra poco.");
  }
  try {
    await store.addBoard(viewer,{ matchId: value(form,"match_id"), region, boardId });
  } catch {
    fail(path,"Board non collegata: potrebbe essere già assegnata o la partita potrebbe essere conclusa.");
  }
  done(path,"Board collegata.");
}

export async function reportWinner(form) {
  return write(fightPath(form),"captain",viewer => store.reportWinner(viewer,{
    matchId: value(form,"match_id"), winnerId: value(form,"winner_id"),
  }),"Esito segnalato all’organizzazione.","Segnalazione non accettata: verifica di partecipare alla partita e che non sia conclusa.");
}

export async function publishWinner(form) {
  return write(fightPath(form),"organizer",viewer => store.publishWinner(viewer,{
    matchId: value(form,"match_id"), winnerId: value(form,"winner_id"),
  }),"Esito pubblicato.","Scegli una squadra che partecipa alla partita.");
}

export async function confirmRoster(form) {
  const players = value(form,"roster").split(/\r?\n/).map(name => name.trim()).filter(Boolean);
  return write("/rounds","captain",viewer => store.confirmRoster(viewer,{
    matchId: value(form,"match_id"), players,
  }),"Roster confermato.","Roster non confermato: servono 10–20 nomi univoci, non assegnati a un’altra squadra, entro la scadenza.");
}
