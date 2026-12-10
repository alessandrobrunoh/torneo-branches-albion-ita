import Link from "next/link";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { getWeapons } from "@/lib/albion";
import { Field } from "@/app/ui/field";
import { Select } from "@/app/ui/select";
import { ItemSlot } from "@/app/ui/item-slot";
import "./weapons.css";

export const metadata = { title: "Armi — Italian Tournament" };

const pageSize = 48;
const slots = { MAIN: "Mano principale", "2H": "Due mani", OFF: "Mano secondaria" };
const TIERS = [{ value: "", label: "Tutti i livelli" }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(t => ({ value: String(t), label: `T${t}` }))];
const SLOTS = [{ value: "", label: "Tutti gli slot" }, ...Object.entries(slots).map(([value, label]) => ({ value, label }))];

export default async function Weapons({ searchParams }) {
  const query = await searchParams;
  const term = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const tier = /^[1-8]$/.test(query.tier) ? Number(query.tier) : null;
  const slot = Object.hasOwn(slots, query.slot) ? query.slot : "";
  let weapons = [];
  let failed = false;
  try { weapons = await getWeapons(); } catch { failed = true; }
  const filtered = weapons.filter(weapon => (!tier || weapon.tier === tier) && (!slot || weapon.slot === slot) &&
    `${weapon.name} ${weapon.id}`.toLowerCase().includes(term.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, "it") || a.tier - b.tier || a.enchantment - b.enchantment);
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(pages, Math.max(1, Number.parseInt(query.page, 10) || 1));
  const href = next => `/weapons?${new URLSearchParams({ ...(term && { q: term }), ...(tier && { tier }), ...(slot && { slot }), page: next })}`;
  const first = (page - 1) * pageSize;

  return <div className="page weapons-page">
    <div className="page-head">
      <div className="page-head-text">
        <h1 className="page-title">Armi</h1>
        <p className="page-subtitle">Armi, oggetti da mano secondaria e varianti per livello e incanto.</p>
      </div>
      <a className="btn btn-secondary" href="/api/albion/weapons?download=1" download>
        <Download size={18} strokeWidth={2} aria-hidden="true"/>Scarica tutto (JSON)
      </a>
    </div>

    <form className="weapons-filters" action="/weapons" role="search">
      <Field label="Nome o ID" icon={Search} name="q" type="search" defaultValue={term} maxLength={80}
        placeholder="Es. Spada larga o T8_MAIN_SWORD" className="weapons-term"/>
      <Select name="tier" label="Livello" options={TIERS} defaultValue={tier ? String(tier) : ""} submitOnChange className="weapons-tier"/>
      <Select name="slot" label="Slot" options={SLOTS} defaultValue={slot} submitOnChange className="weapons-slot"/>
      <button className="btn btn-primary">Filtra</button>
    </form>

    {failed ? <div className="empty-state" role="alert"><h2>Armeria non disponibile</h2><p>Riprova tra poco.</p></div> :
      !filtered.length ? <div className="empty-state"><h2>Nessun risultato</h2><p>Nessun oggetto corrisponde a questi filtri.</p></div> : <>
        <section className="weapons-results" aria-labelledby="weapons-count">
          <div className="weapons-bar">
            <h2 className="section-title" id="weapons-count">{filtered.length.toLocaleString("it-IT")} oggetti</h2>
            <span className="weapons-range">Mostrati {(first + 1).toLocaleString("it-IT")}–{Math.min(first + pageSize, filtered.length).toLocaleString("it-IT")}</span>
          </div>
          <ul className="weapons-grid">{filtered.slice(first, first + pageSize).map(weapon =>
            <li className="weapons-card" key={weapon.id}>
              <ItemSlot type={weapon.id} size={64} label={weapon.name}/>
              <div className="weapons-text">
                <h3 className="weapons-name">{weapon.name}</h3>
                <p className="weapons-meta">T{weapon.tier}{weapon.enchantment ? `.${weapon.enchantment}` : ""} · {slots[weapon.slot]}</p>
                <code className="weapons-id">{weapon.id}</code>
              </div>
            </li>)}</ul>
        </section>
        <nav className="weapons-pages" aria-label="Pagine armeria">
          {page > 1 ? <Link prefetch={false} href={href(page - 1)} className="btn btn-secondary btn-sm">
            <ChevronLeft size={18} strokeWidth={2} aria-hidden="true"/>Precedente</Link>
            : <span className="btn btn-secondary btn-sm is-off" aria-hidden="true"><ChevronLeft size={18} strokeWidth={2}/>Precedente</span>}
          <span className="weapons-page-label">Pagina {page} di {pages}</span>
          {page < pages ? <Link prefetch={false} href={href(page + 1)} className="btn btn-secondary btn-sm">
            Successiva<ChevronRight size={18} strokeWidth={2} aria-hidden="true"/></Link>
            : <span className="btn btn-secondary btn-sm is-off" aria-hidden="true">Successiva<ChevronRight size={18} strokeWidth={2}/></span>}
        </nav>
      </>}
  </div>;
}
