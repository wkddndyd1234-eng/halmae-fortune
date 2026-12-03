import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import test from 'node:test';

const functions = new URL('../netlify/functions/', import.meta.url);

test('Netlify function sources are executable entry points', async () => {
  const entries = await readdir(functions, {withFileTypes: true});
  for (const entry of entries) {
    assert.ok(!entry.isDirectory(), `Review nested Netlify entry points in ${entry.name}`);
    if (!/\.[cm]?[jt]s$/.test(entry.name)) continue;
    const module = await import(new URL(entry.name, functions));
    assert.ok(
      typeof module.default === 'function' || typeof module.handler === 'function',
      `Move internal module ${entry.name} outside the Netlify functions directory`,
    );
  }
});
