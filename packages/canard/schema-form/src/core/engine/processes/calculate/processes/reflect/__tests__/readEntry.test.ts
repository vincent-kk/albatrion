import { readRetiredObservation } from '@/schema-form/core/__tests__/fixtures/readRetiredObservation';

// The child entry of each edge kind: one per property edge, one per position for item and prefix edges, none at the
// root. Run: node --import tsx --import <arr>/harness/register.mjs --test <this file> (from the schema-form package directory).
import assert from 'node:assert/strict';
import { test } from 'vitest';

import { blueprint } from '../../../../compile';
import type { EdgeInput } from '../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../../prepare/utils/buildGraphInput';
import { readEntry } from '../utils/schema/readEntry';

const SCHEMA = {
  type: 'object',
  properties: {
    rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'string' } } } },
    pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], items: { type: 'boolean' } },
  },
};

function childEdge(parent: EdgeInput, name: string): EdgeInput {
  const edge = parent.layout().properties.find((candidate) => candidate.name === name);
  assert.ok(edge, `edge ${name}`);
  return edge;
}

test('the root edge binds no entry and a property edge binds its own whatever the position', () => {
  const root = buildGraphInput(blueprint(SCHEMA)).root;
  assert.equal(readEntry(root), undefined);
  const rows = childEdge(root, 'rows');
  const entry = readEntry(rows);
  assert.equal(entry?.name, 'rows');
  assert.equal(readEntry(rows, 4), entry);
});

test('an item edge binds the entry of the requested position, the same object on every read', () => {
  const rows = childEdge(buildGraphInput(blueprint(SCHEMA)).root, 'rows');
  const item = rows.layout().items?.[0];
  assert.ok(item);
  assert.throws(() => readEntry(item), /needs a position/);
  assert.throws(() => readEntry(item, -1), /needs a position/);
  const third = readEntry(item, 3);
  assert.equal(third?.name, '3');
  assert.equal(readRetiredObservation(third, 'hostPath'), '/rows');
  assert.ok(third?.declarations.length);
  for (const declaration of third.declarations) assert.equal(declaration.path, '/rows/3');
  assert.equal(readEntry(item, 3), third);
  assert.equal(readEntry(item, 0)?.name, '0');
  assert.notEqual(readEntry(item, 0), third);
});

test('a prefix edge binds its position and the tail edge binds the positions after the prefix', () => {
  const pair = childEdge(buildGraphInput(blueprint(SCHEMA)).root, 'pair');
  const { prefix, items } = pair.layout();
  const second = readEntry(prefix[1][0], 1);
  assert.equal(second?.name, '1');
  assert.equal(second?.node.schemaType, 'number');
  assert.equal(second?.declarations[0]?.path, '/pair/1');
  const tail = items?.[0];
  assert.ok(tail);
  const fifth = readEntry(tail, 4);
  assert.equal(fifth?.node.schemaType, 'boolean');
  assert.equal(fifth?.declarations[0]?.path, '/pair/4');
});
