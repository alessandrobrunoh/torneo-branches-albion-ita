import assert from "node:assert/strict";
import test from "node:test";
import { getBattle, getWeapons, normalizeRegion } from "./albion.js";
import { buildStandings, totalsForMatch } from "./standings.js";
import { extractWeapons } from "./weapon-catalog.js";

test("battle details use the event endpoint and preserve upstream totals if coverage is incomplete", async t => {
  const data = {
    id: 12, totalKills: 2, guilds: { g: { name: "Lions", kills: 2, deaths: 0 } },
    players: { a: { name: "Alfa", guildName: "Lions", kills: 2, deaths: 0, killFame: 10 } },
  };
  const kill = {
    BattleId: 12, EventId: 25, Killer: { Id: "a", Name: "Alfa", AverageItemPower: 1, Equipment: { MainHand: { Type: "T5_MAIN_SWORD" } } },
    Victim: { Name: "Beta", AverageItemPower: 1250 },
  };
  const fetch = t.mock.method(globalThis,"fetch", async url => {
    const { pathname } = new URL(url);
    if (pathname.endsWith("/events/battle/12")) return Response.json([kill,kill,{ ...kill, BattleId: 99 }]);
    if (pathname.endsWith("/battles/12")) return Response.json(data);
    assert.fail(`${url} is not a battle endpoint`);
  });
  const result = await getBattle("eu","12");
  assert.equal(fetch.mock.callCount(),2);
  assert.equal(result.totalKills,2);
  assert.equal(result.kills.length,1);
  assert.equal(result.kills[0].ip,1250);
  assert.equal(result.eventsComplete,false);
  assert.equal(result.players[0].kills,2);
  assert.deepEqual(result.players[0].build,["T5_MAIN_SWORD"]);
  assert.deepEqual(result.players[0].gear,["T5_MAIN_SWORD",null,null,null,null,null]);
  assert.throws(() => normalizeRegion("__proto__"),TypeError);
});

test("the weapon catalog includes beginner weapons and enchantments, not tools or crafting mats", async () => {
  const rows = [
    { UniqueName: "T2_MAIN_SWORD", LocalizedNames: { "IT-IT": "Spada" } },
    { UniqueName: "T8_2H_CLAYMORE@4", LocalizedNames: { "EN-US": "Claymore" } },
    { UniqueName: "T8_2H_TOOL_PICK" }, { UniqueName: "T6_ARTEFACT_MAIN_SWORD" },
  ];
  assert.deepEqual(extractWeapons(rows).map(({ id, name, tier, enchantment }) => [id,name,tier,enchantment]), [
    ["T2_MAIN_SWORD","Spada",2,0], ["T8_2H_CLAYMORE@4","Claymore",8,4],
  ]);
  assert.ok((await getWeapons()).some(weapon => weapon.id === "T8_MAIN_SWORD@4"));
});

test("rankings ignore unconfirmed reports and do not break a tie from incomplete boards", async () => {
  const teams = ["A","B","C"].map(name => ({ id: name, name }));
  const matches = [
    { id: "ab", home_id: "A", away_id: "B", winner_id: "A" },
    { id: "bc", home_id: "B", away_id: "C", winner_id: "B" },
    { id: "ca", home_id: "C", away_id: "A", report_winner_id: "C" },
  ];
  assert.deepEqual(buildStandings(teams,matches,new Map([["ab",{ home: 3, away: 2 }]])).map(row =>
    [row.team.id,row.rank,row.points,row.killDiff]), [["A",1,3,1],["B",1,3,null],["C",3,0,null]]);
  const complete = new Map([["ab",{ home: 3, away: 2 }],["bc",{ home: 3, away: 1 }]]);
  assert.deepEqual(buildStandings(teams,matches,complete).map(row => [row.team.id,row.rank]), [["A",1],["B",2],["C",3]]);
  const boards = [{ id: "1", region: "eu" },{ id: "2", region: "eu" }];
  const load = async (_,id) => {
    if (id === "2") throw new Error("unavailable");
    return { guildTotals: [{ name: "a", kills: 3 }, { name: "B ", kills: 4 }] };
  };
  assert.deepEqual((await totalsForMatch(boards.slice(0,1),teams[0],teams[1],load)).score,{ home: 3, away: 4 });
  assert.equal((await totalsForMatch(boards,teams[0],teams[1],load)).score,null);
});
