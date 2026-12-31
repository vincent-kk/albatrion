import { expect, it, vi } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import type { AuthoredSchema } from '@/schema-form/core/engine/foundations/types/jsonSchema';
import { blueprint } from '@/schema-form/core/engine/processes/compile';

import { buildGraphInput } from '../buildGraphInput';
import { compileRoot } from '../compileGraph/utils/compileRoot';
import * as selection from '../compileGraph/utils/needsSelection';
import { readAdmissionFeatures } from '../compileGraph/utils/readAdmissionFeatures';

/** A field may be reached through several finite paths before the first repeated group. */
const link = (name: string) => ({ $ref: '#/$defs/' + name });
const number = { type: 'number' };
const nullable = (properties: object) => ({ type: ['object', 'null'], properties });
const enabled = { active: '/on === 1' };

/**
 * Compile the recursive pass in isolation. A broken cut must fail before exhausting the stack.
 * @param properties - Top-level hosts of the definitions.
 * @param definitions - Definitions shared by the hosts.
 * @returns All reachable templates in compilation order.
 */
function compileGroups(properties: object, definitions: object) {
  const input = buildGraphInput(blueprint({
    type: 'object',
    properties: { on: number, ...properties },
    $defs: definitions,
  } as AuthoredSchema));
  const admission = readAdmissionFeatures(input.root);
  const original = selection.needsSelection;
  const calls = vi.spyOn(selection, 'needsSelection');
  try {
    calls.mockImplementation((...parameters) => {
      if (calls.mock.calls.length > 48) throw Error('Unbounded group expansion');
      return original(...parameters);
    });
    const compiled = compileRoot(input, admission);
    if (typeof compiled === 'string') throw Error(compiled);
    return [...compiled.facts.keys()];
  } finally {
    calls.mockRestore();
  }
}

it('applies a fragment of the referenced object at every depth that opens', () => {
  const ref = link('N');
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { top: ref },
      $defs: {
        N: {
          ...nullable({ next: ref }),
          allOf: [{ properties: { x: { ...number, default: 3 } } }],
        },
      },
    } as AuthoredSchema,
    defaultValue: { top: { next: { next: null } } } as never,
  });
  expect(root.outputValue).toEqual({ top: { x: 3, next: { x: 3, next: null } } });
});

it('cuts a cycle found through a fragment on another cycle', () => {
  const piece = {
    controls: enabled,
    properties: { next: { properties: { extra: link('X') } } },
  };
  const graphs = compileGroups({ top: link('A') }, {
    A: nullable({ next: link('B'), v: number }),
    B: nullable({ up: { allOf: [link('A'), piece] } }),
    X: nullable({ x: link('X') }),
  });
  expect(graphs.some((graph) => graph.key[0] === 'x')).toBe(true);
});

it('links a selected pair of recursive owners back to the same named region', () => {
  const ref = link('node');
  const graphs = compileGroups({ rows: ref }, {
    node: {
      ...nullable({ v: number, next: { ...ref, controls: { active: '../v === 1' } } }),
      allOf: [{ properties: { next: ref }, controls: enabled }],
    },
  });
  // The first level has no condition around it; from the second one on, each asks its place whether it applies.
  const first = graphs.find((graph) => graph.key[0] === 'next')!;
  const second = first.propertyRegions!.get(first.key.indexOf('next', 1))!;
  expect(second.answers!.size).toBe(first.answers!.size + 1);
  expect(second.propertyRegions!.get(second.key.indexOf('next', 1))).toBe(second);
});

it.each([
  ['as they are', link('A')],
  ['in a piece of its own', { allOf: [link('A')] }],
])('opens a recursion that finds its declarations in another order one level below, the last one %s', (_, last) => {
  // The last way ranks `A` on the second level, so `B` stands first there and gives the property its name.
  const shown = { controls: { active: '../go === 1' } };
  const object = (properties: object) => ({ type: 'object', properties: { go: number, ...properties } });
  const settings = (value: number) => ({ ...number, default: value });
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { p: link('A') },
      $defs: {
        A: object({ v: settings(1), next: { type: 'object', ...shown, allOf: [link('A'), link('B'), last] } }),
        B: object({ v: settings(2), w: settings(3), next: { ...link('B'), ...shown } }),
      },
    } as AuthoredSchema,
    defaultValue: { p: { go: 1, next: { go: 1, next: { go: 0 } } } } as never,
  });
  // The values are those of the model.
  expect(root.outputValue).toEqual({
    p: { go: 1, v: 1, next: { go: 1, v: 1, w: 3, next: { go: 0, v: 1, w: 3 } } },
  });
});

it('retains the new child supplied only after two expansions of the same reference', () => {
  const ref = link('N');
  const piece = { properties: { w: { ...number, default: 7 } } };
  const graphs = compileGroups({ top: ref }, {
    N: {
      ...nullable({ v: number, next: ref }),
      allOf: [{
        properties: { next: { properties: { next: piece } } },
        controls: { active: './v === 1' },
      }],
    },
  });
  const first = graphs[0].propertyRegions!.get(graphs[0].key.indexOf('next'))!;
  const second = first.propertyRegions!.get(first.key.indexOf('next', 1))!;
  expect(first.key).not.toContain('w');
  expect(second.key).toContain('w');
});

it('never substitutes a property region for the enclosing recursive row', () => {
  const ref = link('N');
  const graphs = compileGroups({ rows: link('N/properties/rows') }, {
    N: nullable({
      v: number,
      next: { ...ref, controls: { active: '../v === 2' } },
      rows: { type: 'array', items: ref },
    }),
  });
  const row = graphs[0].template[graphs[0].key.indexOf('rows')]!;
  const region = row.propertyRegions!.get(row.key.indexOf('next'))!;
  // A row below the region asks whether it applies; its own region leads back to it.
  const below = region.template[region.key.indexOf('rows')]!;
  expect(below.key[0]).toBe(row.key[0]);
  expect(below.answers!.size).toBe(1);
  const inner = below.propertyRegions!.get(below.key.indexOf('next'))!;
  expect(inner.template[inner.key.indexOf('rows')]).toBe(below);
});
