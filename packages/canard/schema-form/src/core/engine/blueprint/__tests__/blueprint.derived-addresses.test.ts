import { expect, it } from 'vitest';

import { blueprint } from '../blueprint';
import { getFeatureNodeIndex } from '../utils/features/getFeatureNodeIndex';

// filid:contract derived-addresses
it('keeps derived flags at the referring edge and expands a virtual target', () => {
  const schema = blueprint({
    type: 'object',
    $defs: { shared: { type: 'string' } },
    properties: {
      a: { $ref: '#/$defs/shared' },
      b: { $ref: '#/$defs/shared' },
      c: { $ref: '#/$defs/shared' },
      d: { $ref: '#/$defs/shared' },
    },
    options: { virtual: { tuple: { fields: ['c', 'd'] } } },
    controls: {
      fields: [
        { targets: ['a'], controls: { derived: '"a"' } },
        { targets: ['tuple'], controls: { derived: '["c", "d"]' } },
      ],
    },
  });
  const { root } = schema;
  expect(root.childEntries[0].node).toBe(root.childEntries[1].node);
  expect(getFeatureNodeIndex(schema).getDerivedChildren(root)).toEqual(
    new Set(['a', 'c', 'd']),
  );
});

it('keeps literals distinct from positions and the repeated tail', () => {
  const schema = blueprint({
    type: ['object', 'array'],
    properties: { '0': { type: 'string' }, '*': { type: 'string' } },
    prefixItems: [
      { type: 'string', controls: { derived: '"a"' } },
      { type: 'string' },
    ],
    items: { type: 'string', controls: { derived: '"tail"' } },
  });
  expect(getFeatureNodeIndex(schema).getDerivedChildren(schema.root)).toEqual(
    new Set([0, null]),
  );
});

it('includes an inactive fragment and the root derived ancestor', () => {
  const schema = blueprint({
    type: 'object',
    controls: { derived: 'undefined' },
    properties: { p: { type: 'string' }, other: { type: 'string' } },
    allOf: [
      {
        controls: { active: false, derived: '"p"' },
        properties: { p: { type: 'string' } },
      },
    ],
  });
  const index = getFeatureNodeIndex(schema);
  expect(index.derivedNodes.has(schema.root.id)).toBe(true);
  expect(index.getDerivedChildren(schema.root)).toEqual(new Set(['p']));
});

it('reuses bounded static flags while recursive edges materialize on demand', () => {
  const schema = blueprint({
    $ref: '#/$defs/tree',
    $defs: {
      tree: {
        type: 'object',
        properties: {
          a: { type: 'string', controls: { derived: '"a"' } },
          next: { $ref: '#/$defs/tree', controls: { active: false } },
        },
      },
    },
  });
  const index = getFeatureNodeIndex(schema);
  const next = schema.root.childEntries.find(
    ({ name }) => name === 'next',
  )!.node;
  const flags = index.getDerivedChildren(next);
  expect(flags).toEqual(new Set(['a']));
  expect(index.getDerivedChildren(next)).toBe(flags);
});
