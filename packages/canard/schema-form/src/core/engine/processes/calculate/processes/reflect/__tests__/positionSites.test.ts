// readRow and readEffectiveSchema at item and prefix positions: the row is the position's template, the schema is its merged
// schema with the solved kinds, and the edge kind marks the field as an array item, by the same rule as a property edge.
// Run: node --import tsx --import <arr>/harness/register.mjs --test <this file> (from the schema-form package directory).
import assert from 'node:assert/strict';
import { test } from 'vitest';

import { blueprint } from '../../../../compile';
import type { BlueprintNode } from '../../../../../structures/blueprint';
import type { SchemaSite } from '../../../structures/contract/types/calculator';
import type { EdgeInput, Kind } from '../../../structures/contract/types/graphInput';
import { buildGraphInput } from '../../prepare/utils/buildGraphInput';
import { readEffectiveSchema } from '../utils/schema/readEffectiveSchema';
import { readRow } from '../../../structures/contract/utils/rows/readRow';

const SCHEMA = {
  type: 'object',
  properties: {
    rows: { type: 'array', items: { type: 'object', properties: { a: { type: 'string', minLength: 2 } } } },
    pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number', minimum: 3 }], items: { type: 'boolean' } },
  },
};

function siteOf(edge: EdgeInput, kinds: readonly Kind[]): SchemaSite {
  return { edge, selections: edge.contributions, kinds, hasTypeConflict: false };
}

function readFacts(edge: EdgeInput, kinds: readonly Kind[]): { row: BlueprintNode; schema: Record<string, unknown> } {
  const site = siteOf(edge, kinds);
  const { schema } = readEffectiveSchema(site);
  assert.ok(schema !== false && typeof schema === 'object');
  return { row: readRow(site), schema: schema as Record<string, unknown> };
}

function templateOf(root: BlueprintNode, name: string): BlueprintNode {
  const entry = root.childEntries.find((candidate) => candidate.name === name);
  assert.ok(entry, `entry ${name}`);
  return entry.node;
}

test('an item edge reads its template row and its merged schema', () => {
  const analysis = blueprint(SCHEMA);
  const rows = buildGraphInput(analysis).root.layout().properties.find(({ name }) => name === 'rows');
  const item = rows?.layout().items?.[0];
  assert.ok(item);
  assert.equal(item.kind, 'item');
  const { row, schema } = readFacts(item, ['object']);
  assert.equal(row, templateOf(analysis.root, 'rows').item);
  assert.equal(row.kind, 'object');
  assert.equal(schema.type, 'object');
  assert.deepEqual(schema.properties, { a: { type: 'string', minLength: 2 } });
});

test('a prefix edge reads its own position template and the tail edge the repeated one', () => {
  const analysis = blueprint(SCHEMA);
  const pair = buildGraphInput(analysis).root.layout().properties.find(({ name }) => name === 'pair');
  const layout = pair?.layout();
  assert.ok(layout);
  const template = templateOf(analysis.root, 'pair');
  const second = layout.prefix[1][0];
  assert.equal(second.kind, 'prefix');
  const prefixFacts = readFacts(second, ['number']);
  assert.equal(prefixFacts.row, template.prefixItems?.[1]);
  assert.equal(prefixFacts.schema.type, 'number');
  assert.equal(prefixFacts.schema.minimum, 3);
  const tail = layout.items?.[0];
  assert.ok(tail);
  assert.equal(tail.kind, 'item');
  const tailFacts = readFacts(tail, ['boolean']);
  assert.equal(tailFacts.row, template.item);
  assert.equal(tailFacts.schema.type, 'boolean');
});

test('an item and a property with one subschema read the same row facts and schema for the same solved kinds', () => {
  const shape = { type: 'object', properties: { a: { type: 'string', minLength: 2 } } };
  const root = buildGraphInput(blueprint({ type: 'object', properties: { one: shape, rows: { type: 'array', items: shape } } })).root;
  const [one, rows] = ['one', 'rows'].map((name) => root.layout().properties.find((edge) => edge.name === name));
  const item = rows?.layout().items?.[0];
  assert.ok(one && item);
  for (const kinds of [['object'], ['object', 'null'], ['string']] as const) {
    const byItem = readFacts(item, kinds);
    const byProperty = readFacts(one, kinds);
    assert.equal(byItem.row.kind, byProperty.row.kind);
    assert.equal(byItem.row.isNullable, byProperty.row.isNullable);
    assert.deepEqual(byItem.row.schemaType, byProperty.row.schemaType);
    assert.deepEqual(byItem.schema, byProperty.schema);
  }
});
