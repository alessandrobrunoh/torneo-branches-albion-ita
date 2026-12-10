import assert from "node:assert/strict";
import test from "node:test";
import {
  compact, finishedRounds, formatDuration, guildProfiles, isLive, loadFinishedBoards, mainWeapon,
  seasonStats, weaponFamily, weaponNamer,
} from "./season.js";

const wolves = { id: "w", name: "Martlock Wolves", color: "#C84B3B" };
const ravens = { id: "r", name: "Black Ravens", color: "#4F80C2" };
const teams = [wolves, ravens];

const player = (id, name, guild, damage, healing, build) => ({ id, name, guild, damage, healing, build });
const board = (players, extra = {}) => ({
  totalKills: 0, guildTotals: [], kills: [], eventsComplete: true,
  start: "2026-12-01T20:00:00Z", end: "2026-12-01T20:30:00Z", players, ...extra,
});

test("finished boards load in parallel, filtered by round, and unreadable boards are counted", async () => {
  const matches = [
    { id: "a", round: 1, winner_id: "w", boards: [{ region: "eu", id: "1" }, { region: "eu", id: "2" }] },
    { id: "b", round: 2, winner_id: "r", boards: [{ region: "eu", id: "3" }] },
    { id: "c", round: 2, winner_id: null, boards: [{ region: "eu", id: "4" }] },
  ];
  const calls = [];
  const load = async (region, id) => {
    calls.push(id);
    if (id === "2") throw new Error("Albion API returned 500");
    return { id };
  };
  const all = await loadFinishedBoards(matches, { load });
  assert.deepEqual(calls, ["1", "2", "3"]);
  assert.deepEqual(all.map(fight => [fight.match.id, fight.battles.length, fight.failed]), [["a", 1, 1], ["b", 1, 0]]);
  const second = await loadFinishedBoards(matches, { round: 2, load });
  assert.deepEqual(second.map(fight => fight.match.id), ["b"]);
});

test("MVPs are the top damage and healing players of each fight among tournament guilds", () => {
  const fights = [
    { match: { id: "a", round: 1, home_id: "w", away_id: "r" }, failed: 0, battles: [
      board([
        player("p1", "Brakkus", "martlock wolves", 500, 0, ["T8_2H_CLEAVER_HELL@2", "T8_OFF_SHIELD"]),
        player("p2", "Isolde", "Black Ravens", 100, 900, ["T8_MAIN_HOLYSTAFF_AVALON", "T8_OFF_BOOK"]),
        player("x", "Outsider", "Random Guild", 9999, 9999, ["T8_2H_BOW"]),
      ], {
        totalKills: 12, guildTotals: [{ name: "Martlock Wolves", kills: 8, deaths: 4, fame: 1000 }, { name: "Black Ravens", kills: 4, deaths: 8, fame: 500 }],
        kills: [{ killer: "Brakkus", victim: "Isolde", fame: 700 }, { killer: "Outsider", victim: "Brakkus", fame: 200 }],
      }),
      board([player("p1", "Brakkus", "Martlock Wolves", 300, 0, ["T7_2H_CLEAVER_HELL"])], {
        totalKills: 3, start: "2026-12-01T21:00:00Z", end: "2026-12-01T21:45:00Z",
        guildTotals: [{ name: "Martlock Wolves", kills: 3, deaths: 0, fame: 300 }],
      }),
    ] },
    { match: { id: "b", round: 2, home_id: "r", away_id: "w" }, failed: 0, battles: [
      board([
        player("p1", "Brakkus", "Martlock Wolves", 100, 0, ["T8_2H_CLEAVER_HELL"]),
        player("p2", "Isolde", "Black Ravens", 700, 50, ["T8_MAIN_HOLYSTAFF_AVALON"]),
        player("p3", "Fenna", "Martlock Wolves", 0, 400, ["T8_MAIN_HOLYSTAFF_AVALON@1"]),
      ], { totalKills: 20, eventsComplete: false, kills: [{ killer: "Isolde", victim: "Fenna", fame: 1200 }] }),
    ] },
    { match: { id: "c", round: 2 }, failed: 1, battles: [] },
  ];
  const stats = seasonStats(teams, fights);
  assert.equal(stats.fights, 2);
  assert.equal(stats.boards, 3);
  assert.equal(stats.events, 3);
  assert.equal(stats.failed, 1);
  assert.equal(stats.partial, true);
  assert.deepEqual(stats.dps.map(row => [row.name, row.value, row.mvps, row.team.id]), [["Brakkus", 900, 1, "w"], ["Isolde", 800, 1, "r"]]);
  assert.equal(stats.dps[0].weapon, "T8_2H_CLEAVER_HELL@2");
  assert.deepEqual(stats.healers.map(row => [row.name, row.value, row.mvps]), [["Isolde", 950, 1], ["Fenna", 400, 1]]);
  // Brakkus brought the cleaver to both fights (once each, though he played two boards in the first).
  assert.deepEqual(stats.weapons.map(row => [row.family, row.count]), [["MAIN_HOLYSTAFF_AVALON", 3], ["2H_CLEAVER_HELL", 2]]);
  assert.deepEqual(stats.guildTotals.map(row => [row.team.id, row.kills, row.deaths, row.fame]), [["w", 11, 4, 1300], ["r", 4, 8, 500]]);
  assert.equal(stats.records.biggest.match.id, "b");
  assert.equal(stats.records.biggest.kills, 20);
  assert.equal(stats.records.longest.match.id, "a");
  assert.equal(stats.records.longest.ms, 75 * 60000);
  assert.deepEqual([stats.records.richest.killer, stats.records.richest.fame], ["Isolde", 1200]);
  assert.equal(stats.playersPerSide, 1);
});

test("without boards every aggregate is empty instead of zero", () => {
  const stats = seasonStats(teams, [{ match: { id: "a" }, battles: [], failed: 0 }]);
  assert.deepEqual([stats.dps, stats.healers, stats.weapons], [[], [], []]);
  assert.deepEqual(stats.guildTotals.map(row => row.kills), [null, null]);
  assert.deepEqual(stats.records, { biggest: null, longest: null, richest: null });
  assert.equal(stats.playersPerSide, null);
});

test("guild profiles list the most played main weapons and the usual roster size", () => {
  const fights = [{ match: {}, failed: 0, battles: [board([
    player("a", "A", "Black Ravens", 1, 0, ["T8_2H_BOW_KEEPER"]), player("b", "B", "Black Ravens", 1, 0, ["T7_2H_BOW_KEEPER@3"]),
    player("c", "C", "Black Ravens", 1, 0, ["T8_MAIN_CURSEDSTAFF"]),
  ])] }];
  const profiles = guildProfiles(teams, fights);
  assert.deepEqual(profiles.get("r").weapons, ["T8_2H_BOW_KEEPER", "T8_MAIN_CURSEDSTAFF"]);
  assert.equal(profiles.get("r").playersPerFight, 3);
  assert.deepEqual(profiles.get("w"), { weapons: [], playersPerFight: null });
});

test("weapon helpers, formatting, live state and rounds", () => {
  assert.equal(weaponFamily("T8_2H_CLEAVER_HELL@2"), "2H_CLEAVER_HELL");
  assert.equal(mainWeapon(["T8_HEAD_PLATE_SET1", "T8_MAIN_SPEAR"]), "T8_MAIN_SPEAR");
  assert.equal(mainWeapon(null), null);
  const name = weaponNamer([
    { id: "T8_MAIN_HOLYSTAFF_AVALON", name: "Santificatore dell'anziano" },
    { id: "T7_2H_CLEAVER_HELL", name: "Spada affettatrice del gran maestro" },
  ]);
  assert.equal(name("T8_MAIN_HOLYSTAFF_AVALON@3"), "Santificatore");
  assert.equal(name("T7_2H_CLEAVER_HELL"), "Spada affettatrice");
  assert.equal(name("T8_UNKNOWN"), null);
  assert.equal(compact(1310000), "1,31m");
  assert.equal(compact(620000), "0,62m");
  assert.equal(compact(18900000), "18,9m");
  assert.equal(compact(45200), "45k");
  assert.equal(compact(null), "—");
  assert.equal(formatDuration(81 * 60000), "1 h 21 min");
  assert.equal(formatDuration(40 * 60000), "40 min");
  const now = Date.parse("2026-12-10T21:00:00Z");
  assert.equal(isLive({ winner_id: null, scheduled_at: "2026-12-10T20:30:00Z" }, now), true);
  assert.equal(isLive({ winner_id: null, scheduled_at: "2026-12-13T20:30:00Z" }, now), false);
  assert.equal(isLive({ winner_id: "w", scheduled_at: "2026-12-10T20:30:00Z" }, now), false);
  assert.deepEqual(finishedRounds([{ round: 1, winner_id: "a" }, { round: 3, winner_id: "b" }, { round: 4, winner_id: null }, { round: 1, winner_id: "c" }]), [3, 1]);
});
