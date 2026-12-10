// Real Albion item art on a quiet tile. `type` is an Albion item id such as T8_MAIN_SWORD@2.
// `eager` for slots visible on first paint (lazy images can stay blank until scrolled into view).
export function ItemSlot({ type, size = 56, label, eager = false }) {
  const src = type ? `https://render.albiononline.com/v1/item/${encodeURIComponent(type)}.png?size=${Math.min(217, size * 2)}` : null;
  return <span className="item-slot" style={{ "--slot": `${size}px` }} title={label ?? type ?? undefined}>
    {src ? <img src={src} alt={label ?? type} width={size - 6} height={size - 6} loading={eager ? "eager" : "lazy"} decoding="async"/> : <span className="item-empty" aria-hidden="true"/>}
  </span>;
}
