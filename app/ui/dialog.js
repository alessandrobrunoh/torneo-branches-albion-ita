"use client";

import { useId, useRef } from "react";
import { Pencil, Plus, Users } from "lucide-react";

const ICONS = { plus: Plus, pencil: Pencil, users: Users };

// Modal from the kit ("Add a battle board"). Native <dialog>: focus trap, Esc and backdrop for free.
// Put a button with `data-dialog-close` inside the content to close it (e.g. "Annulla").
export function Dialog({ trigger, icon, variant = "primary", title, text, children }) {
  const dialog = useRef(null);
  const titleId = useId();
  const Icon = ICONS[icon];
  return <>
    <button type="button" className={`btn btn-${variant}`} onClick={() => dialog.current?.showModal()}>
      {Icon && <Icon size={18} strokeWidth={2} aria-hidden="true"/>}{trigger}
    </button>
    <dialog ref={dialog} className="dialog" aria-labelledby={titleId}
      onClick={event => {
        if (event.target === dialog.current || event.target.closest("[data-dialog-close]")) dialog.current.close();
      }}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2 className="dialog-title" id={titleId}>{title}</h2>
          {text && <p className="dialog-text">{text}</p>}
        </div>
        {children}
      </div>
    </dialog>
  </>;
}
