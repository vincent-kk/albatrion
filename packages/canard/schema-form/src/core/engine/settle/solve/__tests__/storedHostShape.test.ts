import { expect, it } from 'vitest';

import { settleEquations } from '../utils/graph/settleEquations';
import { readStoredHost } from '../utils/source/readStoredHost';
import { makeSolveInput } from './makeSolveInput';

it('stops before assembling a host beneath a parent-addressed derived ancestor', () => {
  const input = makeSolveInput(
    {
      type: 'object',
      controls: {
        fields: [{ targets: ['q'], controls: { derived: 'undefined' } }],
      },
      properties: {
        q: {
          type: 'object',
          properties: {
            p: { type: 'object', properties: { a: { type: 'string' } } },
          },
        },
      },
    },
    { q: { p: { a: 'stored' } } },
  );
  const { root } = settleEquations(
    { ...input, disableAutomaticWrites: true },
    false,
  );
  const host = root.children[0].children[0];
  expect(host.pointer).toBe('/q/p');
  expect(host.source.value).toEqual({ a: 'stored' });
  expect(readStoredHost(input, host)).toBeUndefined();
});

it('uses the nested resource to filter a referenced child of a terminal payload', () => {
  const input = makeSolveInput(
    {
      $id: 'https://example.test/form.json',
      type: 'object',
      options: { terminal: true },
      properties: { p: { $ref: 'opaque.json' } },
      $defs: {
        scope: {
          $id: 'opaque.json',
          type: 'object',
          properties: { nested: { $ref: '#/$defs/leaf' } },
          $defs: {
            leaf: {
              type: 'object',
              properties: {
                hidden: { type: 'string', controls: { derived: '"hidden"' } },
                keep: { type: 'string' },
              },
            },
          },
        },
      },
    },
    { p: { nested: { hidden: 'stored', keep: 'kept' } } },
  );
  const { root } = settleEquations(input, false);
  expect(root.children).toHaveLength(0);
  expect(readStoredHost(input, root)).toStrictEqual({
    p: { nested: { keep: 'kept' } },
  });
});
