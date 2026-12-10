import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = async file => JSON.parse(await readFile(new URL(`../design/${file}`, import.meta.url), 'utf8'));

test('the design export preserves every screen, component and reference', async () => {
  const { pages, frames, components, unresolvedReferences } = await read('inventory.json');
  assert.deepEqual(pages.map(page => page.name), ['Design System', 'Screens']);
  assert.equal(frames.filter(frame => frame.page === 'Screens').length, 10);
  assert.equal(frames.filter(frame => frame.page === 'Design System').length, 2);
  assert.equal(components.length, 31);
  assert.deepEqual(unresolvedReferences, []);

  const reusable = new Set(components.map(component => component.id));
  const actual = new Set();
  function visit(node) {
    if (node.reusable) actual.add(node.id);
    if (node.type === 'ref') assert.ok(reusable.has(node.ref), `Missing component ${node.ref}`);
    node.children?.forEach(visit);
  }
  for (const { id, file } of frames) {
    const frame = await read(file);
    assert.equal(frame.id, id);
    visit(frame);
  }
  assert.deepEqual(actual, reusable);
});

test('CSS tokens match the exported Pencil variables', async () => {
  const variables = await read('variables.json');
  const css = await readFile(new URL('../design/tokens.css', import.meta.url), 'utf8');
  assert.equal(Object.keys(variables).length, 21);
  for (const [name, { type, value }] of Object.entries(variables)) {
    assert.ok(css.includes(`--${name}: ${type === 'string' ? JSON.stringify(value) : value};`), name);
  }
});
