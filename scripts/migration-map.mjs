import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';

const map = new URL('../registry/MIGRATIONS.md', import.meta.url);

export async function migrationFor(name) {
  const sections = (await readFile(map, 'utf8')).split(/^## /m).slice(1);
  const matches = sections.filter((section) => section.split(/\r?\n/, 1)[0] === name);
  assert.equal(matches.length, 1, `Expected one migration table section for ${name}`);
  return matches[0];
}
