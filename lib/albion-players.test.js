import assert from "node:assert/strict";
import test from "node:test";
import { getBattle } from "./albion.js";
import { guildLetter, guildShort } from "./guild.js";

test("player damage and healing are summed from the participants of every kill event", async t => {
  const data = {
    id: 7, totalKills: 2, guilds: {},
    players: {
      a: { name: "Alfa", guildName: "Lions", kills: 2, deaths: 0, killFame: 10 },
      h: { name: "Hela", guildName: "Lions", kills: 0, deaths: 0, killFame: 0 },
      z: { name: "Zeta", guildName: "Foxes", kills: 0, deaths: 0, killFame: 0 },
    },
  };
  const event = (id, damage, heal) => ({
    BattleId: 7, EventId: id, TimeStamp: `2026-12-10T20:0${id}:00Z`,
    Killer: { Id: "a", Name: "Alfa", AverageItemPower: 1400.4 }, Victim: { Id: "x", Name: "Victim" },
    Participants: [{ Id: "a", DamageDone: damage, SupportHealingDone: 0 }, { Id: "h", DamageDone: 0, SupportHealingDone: heal }],
  });
  t.mock.method(globalThis, "fetch", async url => {
    const { pathname } = new URL(url);
    if (pathname.endsWith("/events/battle/7")) return Response.json([event(1, 500.5, 300), event(2, 250, 120)]);
    return Response.json(data);
  });
  const { players } = await getBattle("eu", "7");
  const byName = Object.fromEntries(players.map(player => [player.name, player]));
  assert.equal(byName.Alfa.damage, 751);
  assert.equal(byName.Alfa.itemPower, 1400);
  assert.equal(byName.Hela.healing, 420);
  // Present in the battle but in no kill event: zero, not unknown.
  assert.equal(byName.Zeta.damage, 0);
  assert.equal(byName.Zeta.itemPower, null);
});

test("guild marks use the last word of the guild name", () => {
  assert.equal(guildShort("Martlock Wolves"), "Wolves");
  assert.equal(guildLetter("Fort Sterling Bears"), "B");
  assert.equal(guildLetter("  "), "?");
});
