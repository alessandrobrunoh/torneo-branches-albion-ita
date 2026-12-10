"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Link as LinkIcon } from "lucide-react";
import { addBoard } from "@/app/actions";
import { Field } from "@/app/ui/field";
import { Select } from "@/app/ui/select";

// Accepts a bare ID or any battle board link (".../battles/184227341", "albion-battles/184227341").
export function boardIdFrom(text) {
  const value = String(text ?? "").trim();
  if (/^\d{1,15}$/.test(value)) return value;
  return /battles?\/(\d{1,15})(?!\d)/i.exec(value)?.[1] ?? /(?:^|\D)(\d{5,15})(?!\d)(?!.*\d)/.exec(value)?.[1] ?? null;
}

// Board sites name the server in the host ("europe.albionbb.com", "east.…"): use it as the region hint.
function regionFrom(text) {
  if (/europe|\beu\b|\bams\b/i.test(text)) return "eu";
  if (/\beast\b|\basia\b|\bsgp\b/i.test(text)) return "asia";
  if (/\bwest\b|americas|\bus\b/i.test(text)) return "us";
  return null;
}

const HM = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
const hm = value => Number.isFinite(Date.parse(value ?? "")) ? HM.format(new Date(value)) : "–";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="btn btn-primary" disabled={pending}>{pending ? "Verifica in corso…" : "Aggiungi board"}</button>;
}

export function AddBoardForm({ matchId, matches, regions, defaultRegion = "eu" }) {
  const form = useRef(null);
  const [link, setLink] = useState("");
  const [region, setRegion] = useState(defaultRegion);
  const [regionKey, setRegionKey] = useState(0);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const boardId = boardIdFrom(link);

  // Preview the board while typing: debounced, and silently skipped if Albion does not answer.
  useEffect(() => {
    setPreview(null);
    if (!boardId) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/albion/battles/${boardId}?region=${region}`, { signal: controller.signal });
        if (!response.ok) return;
        const battle = await response.json();
        setPreview({ id: boardId, start: battle.start, end: battle.end, players: battle.players?.length ?? null, kills: battle.totalKills });
      } catch {
        // No preview: the server action verifies the board again on submit.
      }
    }, 450);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [boardId, region]);

  // The kit Select keeps its own value: read it back after a pick to refresh the preview.
  const syncRegion = () => requestAnimationFrame(() => {
    const value = form.current?.elements.namedItem("region")?.value;
    if (value && value !== region) setRegion(value);
  });

  function onLink(event) {
    const text = event.target.value;
    setLink(text);
    setError(null);
    const hint = regionFrom(text);
    if (hint && hint !== region) { setRegion(hint); setRegionKey(key => key + 1); }
  }

  return <form ref={form} action={addBoard} onSubmit={event => {
    if (!boardId) { event.preventDefault(); setError("Incolla il link di una battle board o il suo ID numerico."); }
  }}>
    <Field label="Link della battle board" icon={LinkIcon} name="board_link" value={link} onChange={onLink} required
      autoComplete="off" spellCheck={false} placeholder="albionbb.com/battles/184227341" error={error}
      help="Le board della stessa partita vengono unite automaticamente."/>
    <input type="hidden" name="board_id" value={boardId ?? ""}/>
    <div className="fight-preview-live" aria-live="polite">
      {preview?.id === boardId && <div className="stat-preview">
        <div><span>Orario</span><strong>{hm(preview.start)} – {hm(preview.end)}</strong></div>
        <div><span>Giocatori</span><strong>{preview.players ?? "–"}</strong></div>
        <div><span>Uccisioni</span><strong>{preview.kills ?? "–"}</strong></div>
      </div>}
    </div>
    <div className="fight-dialog-row" onClick={syncRegion} onKeyUp={syncRegion}>
      <Select name="match_id" label="Partita" options={matches} defaultValue={matchId} required className="fight-dialog-match"/>
      <Select key={regionKey} name="region" label="Regione" options={regions} defaultValue={region} required className="fight-dialog-region"/>
    </div>
    <div className="dialog-actions">
      <button type="button" className="btn btn-ghost" data-dialog-close>Annulla</button>
      <Submit/>
    </div>
  </form>;
}
