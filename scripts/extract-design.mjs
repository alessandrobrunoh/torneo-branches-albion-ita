import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = process.argv[2];
if (!source) throw new Error('Uso: npm run extract:design -- /percorso/untitled.pen');

const { version, children: pages, variables } = JSON.parse(await readFile(source, 'utf8'));
const output = resolve('design');
const components = [];
const frames = [];
const byId = new Map();
const references = new Set();
const externalAssets = new Set();

function visit(node, page) {
  byId.set(node.id, node);
  if (node.reusable) components.push({ id: node.id, name: node.name, page, type: node.type });
  if (node.type === 'ref') references.add(node.ref);
  for (const fill of [node.fill].flat()) {
    if (fill?.type === 'image' && fill.url && !fill.url.startsWith('data:')) externalAssets.add(fill.url);
  }
  node.children?.forEach(child => visit(child, page));
}

for (const page of pages) {
  visit(page, page.name);
  for (const frame of page.children ?? []) {
    const slug = frame.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
    frames.push({ id: frame.id, name: frame.name, page: page.name, file: `frames/${slug}.json`, frame });
  }
}

if (new Set(frames.map(frame => frame.file)).size !== frames.length) throw new Error('Nomi di frame duplicati');

const json = (file, value) => writeFile(resolve(output, file), `${JSON.stringify(value, null, 2)}\n`);
const css = Object.entries(variables).map(([name, { type, value }]) => {
  return `  --${name}: ${type === 'string' ? JSON.stringify(value) : value};`;
});

await mkdir(resolve(output, 'frames'), { recursive: true });
await Promise.all([
  ...frames.map(({ file, frame }) => json(file, frame)),
  json('inventory.json', {
    sourceVersion: version,
    pages: pages.map(({ id, name }) => ({ id, name })),
    frames: frames.map(({ frame, ...item }) => item),
    components,
    unresolvedReferences: [...references].filter(id => !byId.has(id)),
    externalAssets: [...externalAssets],
  }),
  json('variables.json', variables),
  writeFile(resolve(output, 'tokens.css'), `/* Generato da scripts/extract-design.mjs. */\n:root {\n${css.join('\n')}\n}\n`),
]);

console.log(`${pages.length} pagine, ${frames.length} frame, ${components.length} componenti riutilizzabili.`);
