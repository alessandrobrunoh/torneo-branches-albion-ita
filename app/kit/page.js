import { Link2 } from "lucide-react";
import { Guild } from "../ui/guild.js";
import { StatusBadge } from "../ui/badge.js";
import { ItemSlot } from "../ui/item-slot.js";
import { FightCard } from "../ui/fight-card.js";
import { Field } from "../ui/field.js";
import { Select } from "../ui/select.js";
import { Dialog } from "../ui/dialog.js";
import "./kit.css";

export const metadata = { title: "UI kit — Italian Tournament", robots: { index: false } };

// The "Components" board from the Pencil file, built from the real components.
const teams = [
  { id: "w", name: "Martlock Wolves", color: "#C84B3B" }, { id: "r", name: "Black Ravens", color: "#4F80C2" },
  { id: "l", name: "Caerleon Lions", color: "#2A9D96" }, { id: "b", name: "Fort Sterling Bears", color: "#86A040" },
  { id: "f", name: "Lymhurst Foxes", color: "#9469C0" },
];
const [wolves, ravens, lions, bears] = teams;
const fights = [
  { value: "1", label: "Turno 4: Lions vs Foxes" }, { value: "2", label: "Turno 4: Wolves vs Bears" },
  { value: "3", label: "Turno 5: Ravens vs Lions" }, { value: "4", label: "Turno 5: Foxes vs Bears" },
];
const items = ["T8_MAIN_HOLYSTAFF_AVALON", "T8_2H_RAM_KEEPER", "T8_2H_CLEAVER_HELL", "T8_2H_ICECRYSTAL_UNDEAD",
  "T8_2H_AXE_AVALON", "T8_MAIN_ROCKMACE_KEEPER", "T8_HEAD_PLATE_SET3", "T8_ARMOR_CLOTH_SET1",
  "T8_SHOES_LEATHER_SET2", "T8_CAPEITEM_FW_MARTLOCK"];

function Section({ title, note, children }) {
  return <section className="kit-section">
    <div className="kit-head"><h2 className="kit-title">{title}</h2>{note && <p className="kit-note">{note}</p>}</div>
    {children}
  </section>;
}

export default function Kit() {
  return <div className="page kit">
    <Section title="Pulsanti" note="Un'azione primaria per vista. Secondario per le alternative, ghost per la bassa enfasi.">
      <div className="kit-row">
        <button className="btn btn-primary">Aggiungi battle board</button>
        <button className="btn btn-primary" disabled>Aggiungi battle board</button>
        <button className="btn btn-secondary">Vedi partita</button>
        <button className="btn btn-secondary" disabled>Vedi partita</button>
        <button className="btn btn-ghost">Annulla</button>
        <button className="btn btn-ghost" disabled>Annulla</button>
      </div>
    </Section>
    <Section title="Marchi delle gilde" note="Ogni gilda ha un colore ovunque. Il nome sta sempre accanto al marchio.">
      <div className="kit-row kit-marks">{teams.map(team => <Guild key={team.id} team={team} size={40}/>)}</div>
    </Section>
    <Section title="Stato partita">
      <div className="kit-row"><StatusBadge kind="live">Live</StatusBadge><StatusBadge kind="final">Finale</StatusBadge><StatusBadge kind="date">dom 13 dic, 21:00</StatusBadge></div>
    </Section>
    <Section title="Schede" note="La navigazione del sito e le viste di una partita usano la stessa scheda.">
      <nav className="tabs kit-tabs"><a className="tab" aria-current="page" href="#">Riepilogo</a><a className="tab" href="#">Uccisioni</a><a className="tab" href="#">Giocatori e build</a></nav>
    </Section>
    <Section title="Slot oggetto" note="Le vere icone di Albion su una tessera neutra.">
      <div className="kit-row kit-items">{items.map(type => <ItemSlot key={type} type={type}/>)}</div>
    </Section>
    <Section title="Card partita" note="Tutta la card apre la partita. Il vincitore è più luminoso, lo sconfitto arretra.">
      <div className="kit-row kit-cards">
        <FightCard href="#" home={wolves} away={ravens} score={{ home: 96, away: 71 }} winnerId="w" status={{ kind: "final", label: "Finale" }} note="2 board"/>
        <FightCard href="#" home={wolves} away={bears} score={{ home: 38, away: 31 }} live status={{ kind: "live", label: "Live" }} note="Board 2 in corso"/>
        <FightCard href="#" home={ravens} away={lions} status={{ kind: "date", label: "dom 13 dic, 21:00" }}/>
      </div>
    </Section>
    <Section title="Campi" note="Le etichette restano visibili. L'aiuto dice cosa inserire, gli errori come correggere.">
      <div className="kit-row kit-fields">
        <Field label="Link della battle board" icon={Link2} placeholder="Incolla il link di una battle board" help="Le board della stessa partita vengono unite automaticamente."/>
        <Field label="Link della battle board" icon={Link2} defaultValue="184227341" error="Non è un link. Copia l'indirizzo completo della battle board."/>
      </div>
    </Section>
    <Section title="Select e menu">
      <div className="kit-row kit-selects">
        <Select name="fight" label="Partita" options={fights} defaultValue="2"/>
        <Select name="fight-empty" label="Partita" options={fights} required/>
      </div>
    </Section>
    <Section title="Dialog, toast e tooltip">
      <div className="kit-row">
        <Dialog trigger="Aggiungi battle board" icon="plus" title="Aggiungi una battle board"
          text="Incolla il link della board. Gilde, uccisioni e giocatori vengono letti da lì e aggiunti alla partita.">
          <form>
            <Field label="Link della battle board" icon={Link2} defaultValue="albion-battles/184227341" help="Le board della stessa partita vengono unite automaticamente."/>
            <div className="stat-preview"><div><span>Orario</span><strong>21:41 – 22:02</strong></div><div><span>Giocatori</span><strong>96</strong></div><div><span>Uccisioni</span><strong>64</strong></div></div>
            <Select name="dialog-fight" label="Partita" options={fights} defaultValue="2"/>
            <div className="dialog-actions"><button type="button" className="btn btn-ghost" data-dialog-close>Annulla</button><button type="button" className="btn btn-primary" data-dialog-close>Aggiungi board</button></div>
          </form>
        </Dialog>
        <p className="tooltip">Differenza uccisioni: uccisioni meno morti in tutte le partite.</p>
      </div>
    </Section>
  </div>;
}
