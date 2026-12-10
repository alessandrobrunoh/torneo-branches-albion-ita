import assert from "node:assert/strict";
import test from "node:test";
import {
  compact, composition, deadliestWeapons, headToHead, mergePlayers, mvps, timeline, weaponName, weaponRole,
} from "./fight.js";

const sides = ["Martlock Wolves", "Black Ravens"];
const kill = (minute, killerGuild, killerWeapon = "T8_2H_CLEAVER_HELL@1") => ({
  time: new Date(Date.UTC(2026, 11, 6, 20, 4) + minute * 60000).toISOString(), killerGuild, killerWeapon,
});

test("weapon names drop the tier and roles follow the main hand", () => {
  assert.equal(weaponName("T8_2H_CLEAVER_HELL@3"), "Spada affettatrice");
  assert.equal(weaponName("T5_MAIN_HOLYSTAFF_AVALON"), "Santificatore");
  assert.equal(weaponName("T6_2H_ARCANESTAFF"), "Granbastone arcano");
  assert.equal(weaponName("T8_UNKNOWN"), null);
  assert.equal(weaponRole("T8_MAIN_HOLYSTAFF_AVALON"), "healer");
  assert.equal(weaponRole("T8_2H_ENIGMATICORB_MORGANA"), "support");
  assert.equal(weaponRole("T8_MAIN_ROCKMACE_KEEPER"), "tank");
  assert.equal(weaponRole("T8_2H_ICECRYSTAL_UNDEAD"), "ranged");
  assert.equal(weaponRole("T8_2H_CLEAVER_HELL"), "melee");
  assert.equal(weaponRole("T8_OFF_SHIELD"), null);
});

test("kills over time are binned per board, first side above and second below", () => {
  const board = {
    id: "1", start: kill(0).time, end: kill(10).time,
    kills: [kill(0.5, "martlock wolves"), kill(1, "Martlock Wolves"), kill(3, "Black Ravens"), kill(9.9, "Others")],
    guildTotals: [{ name: "Martlock Wolves", kills: 2 }, { name: "Black Ravens", kills: 1 }],
  };
  assert.equal(timeline([board], sides).binMs, 60000);
  const result = timeline([board], sides, { minBinMinutes: 2 });
  assert.equal(result.binMs, 120000);
  assert.equal(result.max, 2);
  assert.deepEqual(result.boards[0].bins, [{ a: 2, b: 0 }, { a: 0, b: 1 }, { a: 0, b: 0 }, { a: 0, b: 0 }, { a: 0, b: 0 }]);
  assert.deepEqual(result.boards[0].score, { a: 2, b: 1 });
  // Long fights get wider bins so the chart keeps a readable number of bars.
  assert.equal(timeline([{ ...board, end: kill(200).time }], sides, { maxBins: 50 }).binMs, 240000);
  assert.equal(timeline([board, { ...board, start: kill(12).time, end: kill(60).time }], sides).binMs, 120000);
});

test("players merge across boards; head to head, MVPs and weapons use the two sides only", () => {
  const boards = [
    { guildTotals: [{ name: "Martlock Wolves", kills: 3, deaths: 1 }, { name: "Black Ravens", kills: 1, deaths: 3 }],
      players: [
        { name: "Brakkus", guild: "Martlock Wolves", kills: 2, deaths: 0, damage: 400, healing: 0, itemPower: 1400, gear: ["T8_2H_CLEAVER_HELL", null, null, null, null, null] },
        { name: "Isolde", guild: "Black Ravens", kills: 0, deaths: 1, damage: 10, healing: 900, itemPower: 1300, gear: ["T8_MAIN_HOLYSTAFF_AVALON"] },
        { name: "Kestrel", guild: "Black Ravens", kills: 1, deaths: 2, damage: 300, healing: 0, itemPower: null, gear: null },
        { name: "Outsider", guild: "Other", kills: 9, deaths: 0, damage: 9999, healing: 9999, itemPower: 1500 },
      ] },
    { guildTotals: [{ name: "martlock wolves", kills: 1, deaths: 0 }],
      players: [{ name: "brakkus", guild: "Martlock Wolves", kills: 1, deaths: 0, damage: 50, healing: 20, itemPower: 1420 }] },
  ];
  const players = mergePlayers(boards);
  const brakkus = players.find(player => player.name === "Brakkus");
  assert.deepEqual([brakkus.kills, brakkus.damage, brakkus.healing, brakkus.itemPower], [3, 450, 20, 1410]);
  const h2h = headToHead(boards, players, sides);
  assert.deepEqual(h2h.kills, [4, 1]);
  assert.deepEqual(h2h.deaths, [1, 3]);
  assert.deepEqual(h2h.players, [1, 2]);
  assert.deepEqual(h2h.damage, [450, 310]);
  assert.deepEqual(h2h.itemPower, [1410, 1300]);
  const best = mvps(players, sides);
  assert.equal(best.dps.top.name, "Brakkus");
  assert.equal(best.dps.other.name, "Kestrel");
  assert.equal(best.healer.top.name, "Isolde");
  assert.equal(best.healer.side, 1);
  assert.equal(best.healer.other.name, "Brakkus");
  assert.deepEqual(mvps([], sides).dps, { top: null, side: 0, other: null, otherSide: 1 });
  assert.equal(mvps([], sides).healer.otherSide, 0);
  const roles = composition(players.filter(player => player.guild !== "Other"));
  assert.deepEqual(roles.map(role => [role.role, role.count]), [["tank", 0], ["healer", 1], ["support", 0], ["melee", 1], ["ranged", 0]]);
  const weapons = deadliestWeapons([kill(1, "Martlock Wolves"), kill(2, "Martlock Wolves", "T7_2H_CLEAVER_HELL@2"), kill(3, "Black Ravens")]);
  assert.deepEqual(weapons.map(row => [row.family, row.guild, row.kills]), [["2H_CLEAVER_HELL", "Martlock Wolves", 2], ["2H_CLEAVER_HELL", "Black Ravens", 1]]);
});

test("compact numbers follow the design with an Italian decimal comma", () => {
  assert.deepEqual([compact(740), compact(412300), compact(999600), compact(2_100_000), compact(null)], ["740", "412k", "1,0m", "2,1m", "–"]);
});
