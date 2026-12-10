import { Fragment } from "react";
import Link from "next/link";
import { ChevronRight, Crown, Swords } from "lucide-react";
import {
  composition, deadliestWeapons, headToHead, mainHand, mvps, sideOf, timeline, weaponName,
} from "@/lib/fight";
import { guildShort } from "@/lib/guild";
import { GuildMark } from "@/app/ui/guild";
import { ItemSlot } from "@/app/ui/item-slot";
import { compact, hm, hms, integer, plural } from "./format.js";

const FEED_START = 8;
const FEED_STEP = 25;
const ROSTER_TOP = 6;
const EMPTY_BINS = 16;
const ROLE_LABELS = { tank: "Tank", healer: "Healer", support: "Supporto", melee: "Mischia", ranged: "Distanza" };

// A guild outside the fight (third parties in an Albion battle) gets a neutral mark.
const teamFor = (guild, teams, sides) => teams[sideOf(guild, sides)] ?? {
  id: guild ?? "none", name: guild || "Senza gilda", color: "var(--surface-3)",
};
const shorts = teams => teams.map(team => guildShort(team.name));
const dash = value => Number.isFinite(value) && value > 0 ? compact(value) : "–";

// Albion did not return every kill event: damage, healing and the charts are partial.
function PartialNote({ partial }) {
  return partial ? <p className="fight-panel-count" title="Albion non ha restituito tutte le uccisioni: grafico, danni e cure sono parziali.">Dati parziali</p> : null;
}

/* Riepilogo */

function Timeline({ teams, sides, boards, linked, partial }) {
  const chart = timeline(boards, sides);
  const short = shorts(teams);
  const minutes = chart.binMs / 60000;
  const height = value => `${(value / Math.max(chart.max, 1)) * 70}%`;
  const bins = (rows, start) => rows.map((bin, index) => {
    const from = start ? new Date(Date.parse(start) + index * chart.binMs).toISOString() : null;
    const label = from ? `${hm(from)}: ${short[0]} ${bin.a}, ${short[1]} ${bin.b}` : undefined;
    return <span className="fight-bin" key={index} title={label}>
      <span className="fight-bin-up">{bin.a > 0 && <span className="fight-bar is-up" style={{ height: height(bin.a), background: teams[0].color }}/>}</span>
      <span className="fight-axis"/>
      <span className="fight-bin-down">{bin.b > 0 && <span className="fight-bar is-down" style={{ height: height(bin.b), background: teams[1].color }}/>}</span>
    </span>;
  });
  return <section className="panel fight-panel fight-timeline" aria-labelledby="fight-timeline-title">
    <div className="fight-panel-head">
      <h2 className="fight-panel-title" id="fight-timeline-title">Uccisioni nel tempo</h2>
      <PartialNote partial={partial}/>
      <span className="header-spacer"/>
      {teams.map((team, index) => <span className="fight-legend" key={team.id}>
        <span className="fight-swatch" style={{ background: team.color }}/>{short[index]} {index ? "sotto" : "sopra"}
      </span>)}
    </div>
    <div className="fight-chart">
      {chart.boards.length ? chart.boards.map((board, index) => <Fragment key={board.id}>
        {index > 0 && <span className="fight-chart-break" aria-hidden="true"/>}
        <figure className="fight-chart-board" style={{ flexGrow: board.bins.length }}>
          <div className="fight-bars" role="img" aria-label={`${boards[index].label}, uccisioni ogni ${minutes} minuti: ${short[0]} sopra, ${short[1]} sotto.`}>
            {bins(board.bins, board.start)}
          </div>
          <figcaption className="fight-chart-axis">
            <span className="fight-chart-time">{hm(board.start)}</span>
            <span className="fight-chart-mid"><b>{boards[index].label}</b>
              <span>{board.score ? `${short[0]} ${board.score.a} – ${board.score.b} ${short[1]}` : "Gilde non trovate nella board"}</span>
            </span>
            <span className="fight-chart-time">{hm(board.end)}</span>
          </figcaption>
        </figure>
      </Fragment>) : <figure className="fight-chart-board">
        <div className="fight-bars" aria-hidden="true">{bins(Array.from({ length: EMPTY_BINS }, () => ({ a: 0, b: 0 })))}</div>
        <figcaption className="fight-chart-axis">
          <span className="fight-chart-time">–</span>
          <span className="fight-chart-mid"><span>{linked ? "Battle board non disponibili" : "Nessuna battle board collegata"}</span></span>
          <span className="fight-chart-time">–</span>
        </figcaption>
      </figure>}
    </div>
  </section>;
}

const H2H_ROWS = [
  ["kills", "Uccisioni", integer], ["deaths", "Morti", integer], ["players", "Giocatori", integer],
  ["damage", "Danni inflitti", compact], ["healing", "Cure prestate", compact], ["itemPower", "Item power medio", integer],
];

function HeadToHead({ teams, values, partial }) {
  return <section className="panel fight-panel fight-h2h" aria-labelledby="fight-h2h-title">
    <div className="fight-h2h-head">
      <h2 className="fight-panel-title" id="fight-h2h-title">Testa a testa</h2>
      <span className="header-spacer"/>
      <GuildMark team={teams[0]} size={24}/><span className="fight-h2h-vs">vs</span><GuildMark team={teams[1]} size={24}/>
    </div>
    {H2H_ROWS.map(([key, label, format]) => {
      const [a, b] = values[key];
      const known = Number.isFinite(a) && Number.isFinite(b) && a + b > 0;
      const share = known ? a / (a + b) : 0.5;
      return <div className="fight-h2h-row" key={key}>
        <div className="fight-h2h-values">
          <strong className={known && a >= b ? "is-lead" : ""}>{format(a)}</strong>
          <span>{label}</span>
          <strong className={known && b >= a ? "is-lead" : ""}>{format(b)}</strong>
        </div>
        <div className={`fight-h2h-bar ${known ? "" : "is-empty"}`} aria-hidden="true">
          <span style={{ width: `calc((100% - 3px) * ${share})`, background: known ? teams[0].color : undefined }}/>
          <span style={{ background: known ? teams[1].color : undefined }}/>
        </div>
      </div>;
    })}
  </section>;
}

function MvpCard({ category, crown, player, team, value, sub, lead }) {
  return <div className="fight-mvp">
    <ItemSlot type={mainHand(player)} size={64} label={weaponName(mainHand(player)) ?? undefined}/>
    <div className="fight-mvp-text">
      <p className={`fight-mvp-category ${crown ? "is-crown" : ""}`}>
        {crown && <Crown size={15} strokeWidth={2} aria-hidden="true"/>}{category}
      </p>
      <p className="fight-mvp-name">{player && <GuildMark team={team} size={18}/>}<span>{player?.name ?? "—"}</span></p>
      <p className={`fight-mvp-value ${lead ? "is-lead" : ""}`}>{player ? value : "—"}</p>
      <p className="fight-mvp-sub">{player ? sub : "Nessun dato"}</p>
    </div>
  </div>;
}

function Mvps({ teams, players, sides }) {
  const best = mvps(players, sides);
  const short = shorts(teams);
  const fighter = player => `${plural(player.kills, "uccisione", "uccisioni")}, ${plural(player.deaths, "morte", "morti")}`;
  const healer = player => plural(player.deaths, "morte", "morti");
  const cards = [
    ["MVP DPS", true, best.dps.top, best.dps.side, "damage", "danni", fighter],
    ["MVP Healer", true, best.healer.top, best.healer.side, "healing", "cure", healer],
    [`Miglior DPS, ${short[best.dps.otherSide]}`, false, best.dps.other, best.dps.otherSide, "damage", "danni", fighter],
    [`Miglior healer, ${short[best.healer.otherSide]}`, false, best.healer.other, best.healer.otherSide, "healing", "cure", healer],
  ];
  return <section className="panel fight-panel fight-mvps" aria-labelledby="fight-mvps-title">
    <h2 className="fight-panel-title" id="fight-mvps-title">MVP</h2>
    <div className="fight-mvp-row">
      {cards.map(([category, crown, player, side, field, unit, sub]) => <MvpCard key={category} category={category} crown={crown}
        player={player} team={teams[side]} lead={crown} value={player && `${compact(player[field])} ${unit}`} sub={player && sub(player)}/>)}
    </div>
  </section>;
}

export function Summary({ teams, sides, boards, players, partial, linked }) {
  return <div className="fight-summary">
    <div className="fight-summary-main">
      <Timeline teams={teams} sides={sides} boards={boards} linked={linked} partial={partial}/>
      <Mvps teams={teams} players={players} sides={sides}/>
    </div>
    <HeadToHead teams={teams} values={headToHead(boards, players, sides)}/>
  </div>;
}

/* Uccisioni */

function FeedPlayer({ name, guild, weapon, teams, sides, victim }) {
  const label = weaponName(weapon);
  return <div className="fight-feed-player">
    <ItemSlot type={weapon} size={44} label={label ?? undefined}/>
    <div className="fight-feed-text">
      <p className="fight-feed-name"><GuildMark team={teamFor(guild, teams, sides)} size={16}/>
        <span className={victim ? "is-victim" : ""}>{name ?? "—"}</span></p>
      <p className="fight-feed-weapon">{label ?? "Arma sconosciuta"}</p>
    </div>
  </div>;
}

export function Kills({ teams, sides, boards, partial, linked, feed, show, href }) {
  const short = shorts(teams);
  const kills = boards.flatMap(board => board.kills.map(kill => ({ ...kill, key: `${board.region}:${board.id}:${kill.id}` })))
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
  const filter = feed === "home" ? 0 : feed === "away" ? 1 : -1;
  const rows = filter < 0 ? kills : kills.filter(kill => sideOf(kill.killerGuild, sides) === filter);
  const limit = Number.isFinite(show) && show > FEED_START ? show : FEED_START;
  const visible = rows.slice(0, limit);
  const weapons = deadliestWeapons(kills);
  const maxWeapon = weapons[0]?.kills ?? 1;
  const filters = [[null, "Entrambe le gilde"], ["home", `Uccisioni ${short[0]}`], ["away", `Uccisioni ${short[1]}`]];
  return <div className="fight-kills">
    <section className="panel fight-panel fight-feed" aria-labelledby="fight-feed-title">
      <div className="fight-feed-head">
        <h2 className="fight-panel-title" id="fight-feed-title">Registro uccisioni</h2>
        <p className="fight-panel-count">{plural(rows.length, "uccisione", "uccisioni")}, le più recenti in fondo</p>
        <span className="header-spacer"/>
        <nav className="segmented fight-filter" aria-label="Filtra per gilda">
          {filters.map(([key, label]) => <Link key={label} href={href({ feed: key, show: null })} prefetch={false} scroll={false}
            aria-current={(key === null ? filter < 0 : feed === key) ? "page" : undefined}>{label}</Link>)}
        </nav>
      </div>
      <div className="fight-table-wrap">
        <table className="fight-table fight-feed-table">
          <colgroup><col className="fight-col-time"/><col/><col className="fight-col-icon"/><col/><col className="fight-col-fame"/><col className="fight-col-ip"/></colgroup>
          <thead><tr><th scope="col">Ora</th><th scope="col">Uccisore</th><th scope="col"><span className="sr-only">Esito</span></th>
            <th scope="col">Vittima</th><th scope="col" className="is-num">Fama</th><th scope="col" className="is-num">IP vittima</th></tr></thead>
          <tbody>
            {visible.length ? visible.map(kill => <tr key={kill.key}>
              <td className="fight-feed-time">{hms(kill.time)}</td>
              <td><FeedPlayer name={kill.killer} guild={kill.killerGuild} weapon={kill.killerWeapon} teams={teams} sides={sides}/></td>
              <td className="fight-feed-icon"><Swords size={18} strokeWidth={2} aria-label="ha ucciso"/></td>
              <td><FeedPlayer name={kill.victim} guild={kill.victimGuild} weapon={kill.victimWeapon} teams={teams} sides={sides} victim/></td>
              <td className="is-num fight-feed-fame">{compact(kill.fame)}</td>
              <td className="is-num fight-feed-ip">{integer(Number.isFinite(kill.ip) ? Math.round(kill.ip) : null)}</td>
            </tr>) : <tr><td colSpan={6} className="fight-table-empty">
              {!linked ? "Nessuna battle board collegata a questa partita." : kills.length ? "Nessuna uccisione per questo filtro." : "Nessuna uccisione disponibile per le board selezionate."}
            </td></tr>}
          </tbody>
        </table>
      </div>
      <div className="fight-feed-foot">
        <p className="fight-foot-note">Mostrate {integer(visible.length)} di {integer(rows.length)}{partial ? " · feed parziale" : ""}</p>
        <span className="header-spacer"/>
        {visible.length < rows.length && <Link className="btn btn-secondary fight-more" href={href({ feed: filter < 0 ? null : feed, show: limit + FEED_STEP })}
          prefetch={false} scroll={false}>Mostra altre {Math.min(FEED_STEP, rows.length - visible.length)}</Link>}
      </div>
    </section>

    <section className="panel fight-panel fight-weapons" aria-labelledby="fight-weapons-title">
      <div className="fight-weapons-head">
        <h2 className="fight-panel-title" id="fight-weapons-title">Armi più letali</h2>
        <p className="fight-panel-count">Uccisioni per arma principale dell’uccisore</p>
      </div>
      {weapons.length ? <ol className="fight-weapon-list">{weapons.map(weapon => {
        const team = teamFor(weapon.guild, teams, sides);
        return <li className="fight-weapon" key={`${weapon.family}|${weapon.guild}`}>
          <ItemSlot type={weapon.type} size={48} label={weaponName(weapon.type) ?? undefined}/>
          <div className="fight-weapon-text">
            <p className="fight-weapon-line"><GuildMark team={team} size={16}/>
              <span className="fight-weapon-name">{weaponName(weapon.type) ?? weapon.family}</span>
              <strong className="fight-weapon-kills">{integer(weapon.kills)}</strong></p>
            <span className="fight-weapon-track" aria-hidden="true">
              <span style={{ width: `${(weapon.kills / maxWeapon) * 97}%`, background: team.color }}/>
            </span>
          </div>
        </li>;
      })}</ol> : <p className="fight-panel-empty">Nessuna uccisione da mostrare.</p>}
    </section>
  </div>;
}

/* Giocatori e build */

function Roster({ team, side, players, sides, tags, all, href, linked, partial }) {
  const roster = players.filter(player => sideOf(player.guild, sides) === side)
    .sort((a, b) => b.kills - a.kills || (b.damage ?? 0) - (a.damage ?? 0) || a.name.localeCompare(b.name));
  const shown = all ? roster : roster.slice(0, ROSTER_TOP);
  const roles = composition(roster);
  const titleId = `fight-roster-${side}`;
  return <section className="panel fight-panel fight-roster" aria-labelledby={titleId}>
    <div className="fight-roster-head">
      <GuildMark team={team} size={32}/>
      <h2 className="fight-panel-title" id={titleId}>{team.name}</h2>
      <span className="header-spacer"/>
      <p className="fight-panel-count">{plural(roster.length, "giocatore", "giocatori")}</p>
    </div>
    <ul className="fight-comp" aria-label="Composizione per ruolo">
      {roles.map(role => <li className="fight-role" key={role.role}>
        <p className="fight-role-line"><span>{ROLE_LABELS[role.role]}</span><strong>{integer(role.count)}</strong></p>
        <span className="fight-role-weapons">{role.types.slice(0, 3).map(type =>
          <ItemSlot key={type} type={type} size={30} label={weaponName(type) ?? undefined}/>)}</span>
      </li>)}
    </ul>
    <div className="fight-table-wrap">
      <table className="fight-table fight-roster-table">
        <colgroup><col/><col className="fight-col-build"/><col className="fight-col-stat"/><col className="fight-col-stat"/><col className="fight-col-big"/><col className="fight-col-big"/></colgroup>
        <thead><tr><th scope="col">Giocatore</th><th scope="col">Build</th><th scope="col" className="is-num">Uccisioni</th>
          <th scope="col" className="is-num">Morti</th><th scope="col" className="is-num">Danni</th><th scope="col" className="is-num">Cure</th></tr></thead>
        <tbody>
          {shown.length ? shown.map(player => {
            const gear = player.gear ?? [mainHand(player), null, null, null, null, null];
            return <tr key={player.name}>
              <th scope="row"><span className="fight-roster-player"><span className="fight-roster-name">{player.name}</span>
                {tags.get(player.name) && <span className="fight-mvp-tag"><Crown size={13} strokeWidth={2} aria-hidden="true"/>{tags.get(player.name)}</span>}</span></th>
              <td><span className="fight-build">{gear.map((type, index) =>
                <ItemSlot key={index} type={type} size={40} label={type ? weaponName(type) ?? undefined : undefined}/>)}</span></td>
              <td className="is-num fight-stat is-strong">{integer(player.kills)}</td>
              <td className="is-num fight-stat">{integer(player.deaths)}</td>
              <td className={`is-num fight-stat ${dash(player.damage) === "–" ? "is-empty" : ""}`}>{dash(player.damage)}</td>
              <td className={`is-num fight-stat ${dash(player.healing) === "–" ? "is-empty" : ""}`}>{dash(player.healing)}</td>
            </tr>;
          }) : <tr><td colSpan={6} className="fight-table-empty">
            {linked ? "Nessun giocatore di questa gilda nelle board selezionate." : "Nessuna battle board collegata a questa partita."}
          </td></tr>}
        </tbody>
      </table>
    </div>
    <div className="fight-roster-foot">
      <p className="fight-foot-note">{roster.length > ROSTER_TOP
        ? all ? `Tutti i ${integer(roster.length)} giocatori per uccisioni` : `Primi ${ROSTER_TOP} di ${integer(roster.length)} per uccisioni`
        : `${plural(roster.length, "giocatore", "giocatori")} per uccisioni`}{partial ? " · dati parziali" : ""}</p>
      <span className="header-spacer"/>
      {roster.length > ROSTER_TOP && <Link className="link-gold" href={href({ all: all ? null : "1" })} prefetch={false} scroll={false}>
        {all ? `Mostra i primi ${ROSTER_TOP}` : `Vedi tutti ${integer(roster.length)}`}<ChevronRight size={16} strokeWidth={2} aria-hidden="true"/>
      </Link>}
    </div>
  </section>;
}

export function Players({ teams, sides, players, partial, linked, all, href }) {
  const best = mvps(players, sides);
  const tags = new Map();
  if (best.dps.top) tags.set(best.dps.top.name, "MVP DPS");
  if (best.healer.top && !tags.has(best.healer.top.name)) tags.set(best.healer.top.name, "MVP Healer");
  return <div className="fight-rosters">
    {teams.map((team, side) => <Roster key={team.id} team={team} side={side} players={players} sides={sides}
      tags={tags} all={all} href={href} linked={linked} partial={partial}/>)}
  </div>;
}
