import Link from "next/link";
import { getWeapons } from "@/lib/albion";
import "./weapons.css";

const pageSize = 48;
const slots = { MAIN: "Mano principale", "2H": "Due mani", OFF: "Mano secondaria" };

export default async function Weapons({ searchParams }) {
  const query = await searchParams;
  const term = typeof query.q === "string" ? query.q.trim().slice(0,80) : "";
  const tier = /^[1-8]$/.test(query.tier) ? Number(query.tier) : null;
  const slot = Object.hasOwn(slots,query.slot) ? query.slot : "";
  let weapons = [];
  let failed = false;
  try { weapons = await getWeapons(); } catch { failed = true; }
  const filtered = weapons.filter(weapon => (!tier || weapon.tier === tier) && (!slot || weapon.slot === slot) &&
    `${weapon.name} ${weapon.id}`.toLowerCase().includes(term.toLowerCase()))
    .sort((a,b) => a.name.localeCompare(b.name,"it") || a.tier-b.tier || a.enchantment-b.enchantment);
  const pages = Math.max(1,Math.ceil(filtered.length/pageSize));
  const page = Math.min(pages, Math.max(1, Number.parseInt(query.page,10) || 1));
  const href = next => `/weapons?${new URLSearchParams({ ...(term && { q: term }), ...(tier && { tier }), ...(slot && { slot }), page: next })}`;

  return <div className="page weapon-page">
    <p className="kicker">ALBION ONLINE · ARMERIA</p><h1 className="page-title">Armi</h1>
    <p className="lede">Sfoglia armi, oggetti da mano secondaria e varianti per livello e incanto.</p>
    <form className="actions" action="/weapons">
      <label className="field">Nome o ID<input name="q" type="search" defaultValue={term} maxLength={80}/></label>
      <label className="field">Livello<select name="tier" defaultValue={tier ?? ""}><option value="">Tutti</option>{[1,2,3,4,5,6,7,8].map(t => <option key={t} value={t}>T{t}</option>)}</select></label>
      <label className="field">Slot<select name="slot" defaultValue={slot}><option value="">Tutti</option>{Object.entries(slots).map(([k,label]) => <option key={k} value={k}>{label}</option>)}</select></label>
      <button className="button">Filtra</button>
      <a className="button secondary" href="/api/albion/weapons?download=1">Scarica tutto (JSON)</a>
    </form>
    {failed ? <p className="notice error" role="alert">Armeria non disponibile. Riprova tra poco.</p> :
      !filtered.length ? <p className="empty compact">Nessun risultato per questi filtri.</p> : <>
        <p className="muted">{filtered.length.toLocaleString("it-IT")} oggetti</p>
        <div className="weapon-grid">{filtered.slice((page-1)*pageSize,page*pageSize).map(weapon =>
          <article className="weapon-card" key={weapon.id}>
            <img src={`https://render.albiononline.com/v1/item/${encodeURIComponent(weapon.id)}.png?size=96`} alt="" loading="lazy" width="64" height="64"/>
            <div><h3>{weapon.name}</h3><p>T{weapon.tier} · Incanto {weapon.enchantment}</p><small>{slots[weapon.slot]}</small></div>
          </article>)}</div>
        <nav className="pagination" aria-label="Pagine armeria">
          {page > 1 && <Link prefetch={false} href={href(page-1)} className="button secondary">← Precedente</Link>}
          <span>Pagina {page} di {pages}</span>
          {page < pages && <Link prefetch={false} href={href(page+1)} className="button secondary">Successiva →</Link>}
        </nav>
      </>}
  </div>;
}
