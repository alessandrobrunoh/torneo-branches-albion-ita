import { readFile, writeFile } from "node:fs/promises";
import { extractWeapons } from "../lib/weapon-catalog.js";

const source = "https://raw.githubusercontent.com/ao-data/ao-bin-dumps/master/formatted/items.json";
const local = process.argv[2];
const raw = local ? JSON.parse(await readFile(local,"utf8")) : await fetch(source, {
  signal: AbortSignal.timeout(30_000),
}).then(response => {
  if (!response.ok) throw new Error(`Albion item dataset: HTTP ${response.status}`);
  return response.json();
});
const items = extractWeapons(raw);
if (items.length < 1000 || new Set(items.map(item => item.id)).size !== items.length) {
  throw new Error("Catalogo incompleto o con ID duplicati, export annullato");
}
await writeFile(new URL("../lib/weapons.json",import.meta.url),`[\n${items.map(item => JSON.stringify(item)).join(",\n")}\n]\n`);
console.log(`${items.length} voci esportate.`);
