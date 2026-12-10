import assert from "node:assert/strict";
import test from "node:test";
import {
  clock, currentRound, daysFrom, featuredMatch, overviewTitle, fightIndex, matchStatus, recordLabel, restingTeams, romeDay,
  rosterDeadline, roundPhase, roundStart, shortDate, signed, weekday,
} from "./schedule.js";

const at = rome => new Date(`${rome}:00+01:00`).toISOString();
const teams = ["w", "r", "l", "b", "f"].map(id => ({ id, name: id }));
const matches = [
  { id: 1, round: 1, home_id: "w", away_id: "r", scheduled_at: at("2026-12-01T21:00"), winner_id: "w" },
  { id: 2, round: 1, home_id: "l", away_id: "b", scheduled_at: at("2026-12-01T22:30"), winner_id: "b" },
  { id: 3, round: 2, home_id: "l", away_id: "f", scheduled_at: at("2026-12-10T20:00"), winner_id: "l" },
  { id: 4, round: 2, home_id: "w", away_id: "b", scheduled_at: at("2026-12-10T21:30"), winner_id: null },
  { id: 5, round: 3, home_id: "r", away_id: "l", scheduled_at: at("2026-12-13T21:00"), winner_id: null },
];

test("dates read in Europe/Rome, short Italian format", () => {
  assert.equal(romeDay(at("2026-12-13T00:30")), "2026-12-13");
  assert.equal(shortDate(at("2026-12-13T21:00")), "dom 13 dic");
  assert.equal(clock(at("2026-12-13T21:00")), "21:00");
  assert.equal(shortDate(null), null);
});

test("roster deadline is the day before the fight", () => {
  const deadline = rosterDeadline(at("2026-12-20T21:00"));
  assert.equal(shortDate(deadline), "sab 19 dic");
  assert.equal(weekday(deadline), "sabato");
  assert.equal(romeDay(rosterDeadline(at("2027-01-01T21:00"))), "2026-12-31");
  assert.equal(rosterDeadline(null), null);
});

test("fight status: final, live only after kickoff on the same day, otherwise scheduled", () => {
  const now = new Date(at("2026-12-10T21:40"));
  assert.equal(matchStatus(matches[0], now), "final");
  assert.equal(matchStatus(matches[3], now), "live");
  assert.equal(matchStatus(matches[3], new Date(at("2026-12-10T21:00"))), "scheduled");
  assert.equal(matchStatus(matches[4], now), "scheduled");
  assert.equal(matchStatus({ ...matches[3], scheduled_at: at("2026-12-09T21:30") }, now), "scheduled");
});

test("featured fight: live, then next, then last result", () => {
  assert.equal(featuredMatch(matches, new Date(at("2026-12-10T21:40"))).id, 4);
  assert.equal(featuredMatch(matches, new Date(at("2026-12-10T19:00"))).id, 4);
  assert.equal(featuredMatch(matches, new Date(at("2026-12-11T10:00"))).id, 5);
  const done = matches.map(match => ({ ...match, winner_id: match.winner_id ?? match.home_id }));
  assert.equal(featuredMatch(done, new Date(at("2026-12-20T10:00"))).id, 5);
  assert.equal(featuredMatch([]), null);
});

test("rounds: current round, phase, start date, resting guild and fight order", () => {
  assert.equal(currentRound(matches), 2);
  assert.equal(currentRound([]), null);
  assert.equal(currentRound(matches.slice(0, 2)), 1);
  assert.deepEqual([1, 2, 3].map(round => roundPhase(round, 2)), ["past", "current", "future"]);
  assert.equal(roundStart(matches, 2), matches[2].scheduled_at);
  assert.deepEqual(restingTeams(teams, matches, 1).map(team => team.id), ["f"]);
  assert.deepEqual(restingTeams(teams, matches, 9), []);
  assert.equal(fightIndex(matches, matches[3]), 2);
});

test("overview headline follows the current round", () => {
  assert.equal(overviewTitle([]), "Il torneo sta per iniziare");
  assert.equal(overviewTitle(matches, new Date(at("2026-12-10T12:00"))), "Il turno 2 è stasera");
  const round2Done = matches.map(match => match.round === 2 ? { ...match, winner_id: match.home_id } : match);
  assert.equal(overviewTitle(round2Done, new Date(at("2026-12-12T12:00"))), "Il turno 3 è domani");
  assert.equal(overviewTitle(round2Done, new Date(at("2026-12-11T12:00"))), "Il turno 3 si gioca domenica 13 dicembre");
  assert.equal(overviewTitle(round2Done, new Date(at("2026-12-14T12:00"))), "Il turno 3 è in programma");
  assert.equal(overviewTitle(matches.map(match => ({ ...match, winner_id: "w" }))), "Il torneo è concluso");
  assert.equal(daysFrom(at("2026-12-11T00:10"), new Date(at("2026-12-10T23:50"))), 1);
});

test("labels", () => {
  assert.equal(recordLabel(2, 1), "2 vittorie, 1 sconfitta");
  assert.equal(recordLabel(1, 2), "1 vittoria, 2 sconfitte");
  assert.equal(recordLabel(0, 0), "Nessuna partita giocata");
  assert.equal(signed(16), "+16");
  assert.equal(signed(0), "0");
  assert.equal(signed(-4), "-4");
  assert.equal(signed(null), "—");
});
