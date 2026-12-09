import { expect, it } from 'vitest';

import type { LineageCounts } from '../../types/budget';
import type { SolveResult } from '../../types/solve';
import { chargeLineageLayer } from '../../utils/budget/chargeLineageLayer';
import { solve } from '../solve';
import { makeSolveInput } from './makeSolveInput';

it('refuses all demands when one effective write carries the exhausted count', () => {
  const schema = {
    $ref: '#/$defs/link',
    $defs: {
      link: {
        type: 'object',
        controls: {
          fields: [
            {
              targets: ['left', 'right'],
              controls: { active: './again === true' },
            },
          ],
        },
        properties: {
          again: { type: 'boolean' },
          left: { $ref: '#/$defs/link' },
          right: { $ref: '#/$defs/link' },
        },
      },
    },
  };
  const declaration = '#/$defs/link/controls/fields/0/controls/active';
  const input = makeSolveInput(schema, {
    again: true,
    left: { again: true },
    right: { again: true },
  });
  const result = solve({
    ...input,
    provenance: [
      {
        path: ['left', 'again'],
        inheritedCounts: new Map([[declaration, 64]]),
        suppliedPaths: [],
      },
      {
        path: ['right', 'again'],
        inheritedCounts: new Map(),
        suppliedPaths: [],
      },
    ],
  });
  expect(result.kind).toBe('budget');
  if (result.kind !== 'budget' || result.failure.kind !== 'lineage')
    throw new Error('Expected refusal of a recursive discovery layer');
  expect(
    result.failure.members.map(({ materializedPath }) => materializedPath),
  ).toEqual([
    ['left', 'left'],
    ['right', 'right'],
  ]);
});

it('gives a new child allocated by the opening write its own birth ancestry', () => {
  const schema = {
    $ref: '#/$defs/node',
    $defs: {
      node: {
        type: 'object',
        properties: {
          next: { $ref: '#/$defs/node' },
          value: { type: 'number' },
        },
      },
    },
  };
  const input = makeSolveInput(schema, { next: { next: { value: 1 } } });
  const declaration = '#/$defs/node/properties/value/controls/injectTo';
  const newChild = ['next', 'next', 'value'];
  const childSlot = newChild.reduce(
    (parent, name) => parent + '/' + JSON.stringify(name),
    'root',
  );
  const state = solve({
    ...input,
    stepLineage: new Map([[declaration, 64]]),
    writeBirths: {
      slots: new Map([
        [childSlot, { ordinal: 0, lineage: new Map([[declaration, 1]]) }],
      ]),
      gaps: new Map(),
    },
  });
  expect(nextCount(state, newChild, declaration)).toBe(2);
});

it('gives a replacement the selecting write ancestry', () => {
  const schema = {
    type: 'object',
    properties: {
      choose: { type: 'boolean' },
      target: { type: 'string', controls: { active: '../choose !== true' } },
    },
    allOf: [
      {
        properties: {
          target: {
            type: 'number',
            controls: { active: '../choose === true' },
          },
        },
      },
    ],
  };
  const input = makeSolveInput(schema, { choose: true });
  const template = input.blueprint.root.childEntries.find(
    ({ name }) => name === 'target',
  )?.node;
  if (!template) throw new Error('Missing target');
  const slot = input.resolveSourceSlot(['target'], template.id, 'root');
  const declaration = '#/properties/target/controls/injectTo';
  const state = solve({
    ...input,
    nextInstance: 2,
    sources: new Map([
      ...input.sources,
      [
        slot,
        {
          slot,
          parentSlot: 'root',
          path: ['target'],
          instance: 1,
          nodeType: 'string',
          template: template.id,
          value: 'old',
        },
      ],
    ]),
    lineage: new Map([[1, new Map([[declaration, 64]])]]),
    provenance: [
      {
        path: ['choose'],
        suppliedPaths: [['choose']],
        inheritedCounts: new Map([[declaration, 1]]),
      },
    ],
  });
  expect(nextCount(state, ['target'], declaration)).toBe(2);
});

/**
 * Spend the next firing against the ancestry Solve returned for a fresh path.
 * @param result - Complete Solve with its allocation advances.
 * @param path - Address of the newly created field.
 * @param declaration - Authored firing whose chain should survive the creation.
 * @returns Admitted chain count, or absence when the firing is refused.
 */
function nextCount(
  result: SolveResult,
  path: readonly string[],
  declaration: string,
): number | undefined {
  if (result.kind !== 'solved') throw new Error('Expected a solved birth');
  const birth = result.lineageAdvances.find(
    (advance) =>
      advance.kind === 'created' &&
      JSON.stringify(advance.instance.source.path) === JSON.stringify(path),
  );
  if (birth?.kind !== 'created')
    throw new Error('Missing lifetime at ' + path.join('/'));
  const request = {
    instance: birth.instance.source.instance,
    order: [0],
    path,
    declaration,
    schemaPath: declaration,
    inherited: birth.instance.lineage,
  };
  const ledger = {
    lineage: new Map<number, LineageCounts>(),
    volumes: new Map(),
    layer: 0,
  };
  const admission = chargeLineageLayer(ledger, [request]);
  return admission.kind === 'admitted'
    ? admission.charges.get(request)?.count
    : undefined;
}
