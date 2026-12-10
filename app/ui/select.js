"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

// Select from the design kit ("Select and menu"). ARIA select-only combobox:
// the value travels in a regular form field, so it works with server actions and GET forms.
// options: [{ value, label, disabled? }]
export function Select({
  name, label, options, defaultValue = "", placeholder = "Seleziona", required = false,
  disabled = false, help, error, submitOnChange = false, className = "", id,
}) {
  const autoId = useId();
  const baseId = id ?? autoId;
  const [value, setValue] = useState(String(defaultValue ?? ""));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [up, setUp] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const root = useRef(null);
  const box = useRef(null);
  const menu = useRef(null);
  const field = useRef(null);
  const typed = useRef({ text: "", at: 0 });
  const selectedIndex = options.findIndex(option => String(option.value) === value);
  const selected = options[selectedIndex];
  const enabled = index => index >= 0 && index < options.length && !options[index].disabled;

  useEffect(() => {
    if (!open) return;
    const close = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open || active < 0) return;
    menu.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function show() {
    if (disabled) return;
    const rect = box.current.getBoundingClientRect();
    const height = Math.min(options.length * 46 + 12, 320);
    setUp(rect.bottom + 8 + height > window.innerHeight && rect.top - 8 - height > 0);
    setActive(enabled(selectedIndex) ? selectedIndex : options.findIndex(option => !option.disabled));
    setOpen(true);
  }

  function choose(index) {
    if (!enabled(index)) return;
    const next = String(options[index].value);
    setValue(next);
    setInvalid(false);
    setOpen(false);
    box.current?.focus();
    if (submitOnChange && next !== value) {
      // Wait for the hidden field to receive the new value before submitting.
      requestAnimationFrame(() => field.current?.form?.requestSubmit());
    }
  }

  function move(from, step) {
    for (let i = from + step; i >= 0 && i < options.length; i += step) if (enabled(i)) return i;
    return from;
  }

  function typeahead(key) {
    const now = Date.now();
    typed.current = { text: (now - typed.current.at > 600 ? "" : typed.current.text) + key.toLowerCase(), at: now };
    const start = open ? active : selectedIndex;
    const order = [...options.keys()].map(i => (i + start + 1) % options.length);
    return order.find(i => enabled(i) && options[i].label.toLowerCase().startsWith(typed.current.text)) ?? -1;
  }

  function onKeyDown(event) {
    const { key } = event;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) { event.preventDefault(); show(); }
      else if (key.length === 1 && /\S/.test(key)) {
        const index = typeahead(key);
        if (index >= 0) choose(index);
      }
      return;
    }
    if (key === "ArrowDown") { event.preventDefault(); setActive(move(active, 1)); }
    else if (key === "ArrowUp") { event.preventDefault(); setActive(move(active, -1)); }
    else if (key === "Home") { event.preventDefault(); setActive(move(-1, 1)); }
    else if (key === "End") { event.preventDefault(); setActive(move(options.length, -1)); }
    else if (key === "Enter" || key === " ") { event.preventDefault(); choose(active); }
    else if (key === "Escape") { event.preventDefault(); setOpen(false); }
    else if (key === "Tab") { if (enabled(active)) choose(active); setOpen(false); }
    else if (key.length === 1 && /\S/.test(key)) {
      const index = typeahead(key);
      if (index >= 0) setActive(index);
    }
  }

  const describedBy = [error || invalid ? `${baseId}-error` : null, help ? `${baseId}-help` : null].filter(Boolean).join(" ") || undefined;
  const Chevron = open ? ChevronUp : ChevronDown;
  return <div className={`select ${className}`} ref={root}>
    {label && <span className="field-label" id={`${baseId}-label`}>{label}</span>}
    <div className="select-anchor">
      <div
        ref={box} id={`${baseId}-box`} role="combobox" tabIndex={disabled ? -1 : 0}
        className={`select-box ${open ? "is-open" : ""} ${error || invalid ? "is-error" : ""}`}
        aria-labelledby={label ? `${baseId}-label ${baseId}-box` : undefined}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={`${baseId}-menu`}
        aria-activedescendant={open && active >= 0 ? `${baseId}-option-${active}` : undefined}
        aria-required={required || undefined} aria-invalid={error || invalid ? true : undefined}
        aria-disabled={disabled || undefined} aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}
      >
        <span className={`select-value ${selected ? "" : "is-placeholder"}`}>{selected?.label ?? placeholder}</span>
        <Chevron className="select-chevron" size={18} strokeWidth={2} aria-hidden="true"/>
      </div>
      <ul ref={menu} id={`${baseId}-menu`} role="listbox" aria-labelledby={label ? `${baseId}-label` : undefined}
        className={`menu ${up ? "is-up" : ""}`} hidden={!open} tabIndex={-1}>
        {options.map((option, index) => {
          const isSelected = index === selectedIndex;
          return <li key={String(option.value)} id={`${baseId}-option-${index}`} data-index={index} role="option"
            aria-selected={isSelected} aria-disabled={option.disabled || undefined}
            className={`menu-item ${index === active ? "is-active" : ""} ${isSelected ? "is-selected" : ""}`}
            onPointerMove={() => enabled(index) && index !== active && setActive(index)}
            onPointerDown={event => event.preventDefault()} onClick={() => choose(index)}>
            <span className="menu-label">{option.label}</span>
            {isSelected && <Check className="menu-check" size={18} strokeWidth={2} aria-hidden="true"/>}
          </li>;
        })}
      </ul>
    </div>
    {/* The real form field. Hidden from the accessibility tree; invalid states move focus to the combobox. */}
    <input ref={field} className="select-field" name={name} value={value} required={required} disabled={disabled}
      tabIndex={-1} aria-hidden="true" onChange={() => {}}
      onInvalid={event => { event.preventDefault(); setInvalid(true); box.current?.focus(); }}/>
    {(error || invalid) && <span className="field-help is-error" id={`${baseId}-error`}>{error || "Scegli un'opzione."}</span>}
    {help && <span className="field-help" id={`${baseId}-help`}>{help}</span>}
  </div>;
}
