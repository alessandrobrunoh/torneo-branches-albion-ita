import { randomUUID } from "node:crypto";
import { getDb, isDatabaseConfigured } from "./db.js";

const empty = () => ({ teams: [], matches: [], configured: false });
const ensureConfigured = () => {
  if (!isDatabaseConfigured()) throw new Error("Database is not configured");
  return getDb();
};
const requireRole = (viewer, role) => {
  if (!viewer?.id || viewer.role !== role) throw new Error("FORBIDDEN");
};
const transaction = async (fn) => {
  const tx = await ensureConfigured().transaction("write");
  try { const result = await fn(tx); await tx.commit(); return result; }
  catch (error) { await tx.rollback(); throw error; }
};
const id = () => randomUUID();
const romeDate = value => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit",
}).format(new Date(value));

export async function readTournament() {
  if (!isDatabaseConfigured()) return empty();
  const db = getDb();
  const [{ rows: teams }, { rows: matches }, { rows: boards }, { rows: rosters }] = await Promise.all([
    db.execute("SELECT id,name,color,captain FROM teams ORDER BY name"),
    db.execute("SELECT id,round,home_id,away_id,scheduled_at,winner_id,report_winner_id,report_conflict FROM matches ORDER BY round,scheduled_at"),
    db.execute("SELECT match_id,region,board_id FROM match_boards"),
    db.execute("SELECT match_id,team_id,players,confirmed_at FROM rosters"),
  ]);
  return {
    teams,
    matches: matches.map(m => ({
      ...m, report_conflict: Boolean(m.report_conflict),
      boards: boards.filter(b => b.match_id === m.id).map(({ region, board_id }) => ({ region, id: board_id })),
      rosters: rosters.filter(r => r.match_id === m.id).map(r => ({ ...r, players: JSON.parse(r.players) })),
    })),
    configured: true,
  };
}

export async function createTeam(viewer, { name, color, captain }) {
  requireRole(viewer, "organizer");
  name = String(name ?? "").trim(); color = String(color ?? ""); captain = String(captain ?? "").trim();
  if (name.length < 1 || name.length > 80 || !/^#[0-9a-f]{6}$/i.test(color) || captain.length > 80) throw new Error("INVALID_TEAM");
  return transaction(async tx => {
    const count = await tx.execute("SELECT count(*) AS n FROM teams");
    if (Number(count.rows[0].n) >= 5) throw new Error("TEAM_LIMIT");
    const teamId = id();
    await tx.execute({ sql: "INSERT INTO teams(id,name,color,captain) VALUES(?,?,?,?)", args: [teamId,name,color,captain] });
    return teamId;
  });
}

export async function createMatch(viewer, { round, homeId, awayId, scheduledAt }) {
  requireRole(viewer, "organizer");
  if (!Number.isInteger(round) || round < 1 || round > 5 || !homeId || !awayId || homeId === awayId) throw new Error("INVALID_MATCH");
  return transaction(async tx => {
    const teams = await tx.execute({ sql: "SELECT id FROM teams WHERE id IN (?,?)", args: [homeId,awayId] });
    if (teams.rows.length !== 2) throw new Error("INVALID_MATCH");
    const clash = await tx.execute({ sql: "SELECT 1 FROM matches WHERE round=? AND (home_id IN (?,?) OR away_id IN (?,?))", args: [round,homeId,awayId,homeId,awayId] });
    if (clash.rows.length) throw new Error("ROUND_CONFLICT");
    const matchId = id();
    await tx.execute({ sql: "INSERT INTO matches(id,round,home_id,away_id,scheduled_at) VALUES(?,?,?,?,?)", args: [matchId,round,homeId,awayId,scheduledAt || null] });
    return matchId;
  });
}

export async function addBoard(viewer, { matchId, region, boardId }) {
  requireRole(viewer, "organizer");
  if (!["eu","us","asia"].includes(region) || !/^[0-9]{1,15}$/.test(String(boardId))) throw new Error("INVALID_BOARD");
  await transaction(async tx => {
    const result = await tx.execute({ sql: "SELECT winner_id FROM matches WHERE id=?", args: [matchId] });
    if (!result.rows.length || result.rows[0].winner_id) throw new Error("MATCH_CLOSED");
    await tx.execute({ sql: "INSERT INTO match_boards(match_id,region,board_id) VALUES(?,?,?)", args: [matchId,region,String(boardId)] });
  });
}

export async function reportWinner(viewer, { matchId, winnerId }) {
  requireRole(viewer, "captain");
  if (!viewer.teamId) throw new Error("FORBIDDEN");
  await transaction(async tx => {
    const { rows } = await tx.execute({ sql: "SELECT * FROM matches WHERE id=?", args: [matchId] });
    const m = rows[0];
    if (!m || ![m.home_id,m.away_id].includes(viewer.teamId)) throw new Error("FORBIDDEN");
    if (m.winner_id || ![m.home_id,m.away_id].includes(winnerId)) throw new Error("INVALID_RESULT");
    await tx.execute({ sql: "INSERT INTO result_reports(match_id,team_id,winner_id) VALUES(?,?,?) ON CONFLICT(match_id,team_id) DO UPDATE SET winner_id=excluded.winner_id", args: [matchId,viewer.teamId,winnerId] });
    const { rows: reports } = await tx.execute({ sql: "SELECT winner_id FROM result_reports WHERE match_id=? ORDER BY team_id", args: [matchId] });
    await tx.execute({ sql: "UPDATE matches SET report_winner_id=?,report_conflict=? WHERE id=?", args: [reports[0].winner_id,Number(new Set(reports.map(r => r.winner_id)).size > 1),matchId] });
  });
}

export async function publishWinner(viewer, { matchId, winnerId }) {
  requireRole(viewer, "organizer");
  await transaction(async tx => {
    const result = await tx.execute({ sql: "UPDATE matches SET winner_id=?,report_conflict=0 WHERE id=? AND ? IN(home_id,away_id)", args: [winnerId,matchId,winnerId] });
    if (!Number(result.rowsAffected)) throw new Error("INVALID_RESULT");
  });
}

export async function confirmRoster(viewer, { matchId, players }) {
  requireRole(viewer, "captain");
  if (!viewer.teamId) throw new Error("FORBIDDEN");
  if (!Array.isArray(players) || players.length < 10 || players.length > 20 ||
      players.some(p => typeof p !== "string" || p.trim().length < 1 || p.trim().length > 80) ||
      new Set(players.map(p => p.trim().toLowerCase())).size !== players.length) throw new Error("INVALID_ROSTER");
  await transaction(async tx => {
    const { rows } = await tx.execute({ sql: "SELECT * FROM matches WHERE id=?", args: [matchId] });
    const m = rows[0];
    if (!m || ![m.home_id,m.away_id].includes(viewer.teamId)) throw new Error("FORBIDDEN");
    if (m.winner_id || (m.scheduled_at && romeDate(Date.now()) >= romeDate(m.scheduled_at))) throw new Error("ROSTER_CLOSED");
    const { rows: existing } = await tx.execute("SELECT team_id,players FROM rosters");
    const submitted = new Set(players.map(p => p.trim().toLowerCase()));
    if (existing.filter(r => r.team_id !== viewer.teamId).some(r => JSON.parse(r.players).some(p => submitted.has(p.trim().toLowerCase())))) throw new Error("PLAYER_ON_OTHER_TEAM");
    await tx.execute({ sql: "INSERT INTO rosters(match_id,team_id,players) VALUES(?,?,?) ON CONFLICT(match_id,team_id) DO UPDATE SET players=excluded.players,confirmed_at=CURRENT_TIMESTAMP", args: [matchId,viewer.teamId,JSON.stringify(players)] });
  });
}
