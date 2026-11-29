import { afterAll, expect, it } from 'vitest';

import { annotateGeneratedSchema } from '../../../__tests__/step-reference/front-end-parity/annotateGeneratedSchema';
import { generateForm } from '../../../__tests__/step-reference/generateForm';
import type { State } from '../../../__tests__/step-reference/types';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

/** Every fixed range of seeds used by the reference's generator. */
const starts = [
  0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320,
  340, 360,
];

const coverage = {
  comparisons: 0,
  reversed: 0,
  afterWrite: 0,
  evaluated: 0,
  advanced: 0,
  liveChanged: 0,
  selectedTypeChanged: 0,
  created: 0,
  invalidated: 0,
  provenance: 0,
  lineage: 0,
};

afterAll(() => {
  console.log('FIRST_SOLVE_COVERAGE', JSON.stringify(coverage));
});

it.each(starts)(
  'compares the first Solve of generated operations from seeds beginning at %i',
  (start) => {
    let compared = 0;
    for (let seed = start; seed < start + 20; seed++) {
      const form = generateForm(seed);
      const schema = annotateGeneratedSchema(form.schema);
      let state: State | undefined;
      for (const [index, { operation }] of form.operations
        .slice(0, 3)
        .entries()) {
        state = recordFirstReferenceSolves(
          () => step(schema, state, operation),
          (incoming, facts) => {
            const label = `seed ${seed} operation ${index}`;
            const { input, actual } = expectReferenceState(
              schema,
              incoming,
              facts,
              label,
            );
            expect(
              calculateSolution(input, true),
              label + ' reversed independent order',
            ).toEqual(actual);
            coverage.reversed++;
            compared++;
            coverage.comparisons++;
            if (index === 0) return;
            coverage.afterWrite++;
            if (input.invalidatedAncestors.length) coverage.invalidated++;
            if (input.provenance.length) coverage.provenance++;
            if (input.lineage.size) coverage.lineage++;
            if (
              actual.evaluations.some(({ declaration }) =>
                declaration.endsWith('/derived'),
              )
            )
              coverage.evaluated++;
            if (actual.kind !== 'solved') return;
            if (actual.derivedAdvance.length) coverage.advanced++;
            if (actual.lineageAdvances.some(({ kind }) => kind === 'created'))
              coverage.created++;
            const previous = input.previouslyLiveInstances;
            if (
              actual.view.fields.size !== previous.size ||
              [...actual.view.fields.keys()].some(
                (instance) => !previous.has(instance),
              )
            )
              coverage.liveChanged++;
            if (
              [...actual.view.fields.values()].some(({ context, types }) => {
                const prior = incoming.committed.get(context.dataPath)?.types;
                return (
                  prior &&
                  (prior.length !== types.length ||
                    prior.some((type, position) => type !== types[position]))
                );
              })
            )
              coverage.selectedTypeChanged++;
          },
        ).state;
      }
    }
    expect(compared).toBeGreaterThanOrEqual(40);
  },
);

it('compares fields allocated by the first Solve of a triggering write', () => {
  const schema = {
    type: 'object',
    properties: {
      count: { type: 'number' },
      rows: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: 'Array.from({ length: ../count }, (_, i) => i)' },
      },
    },
  };
  const loaded = step(schema, undefined, { kind: 'load', value: { count: 0 } });
  let created: unknown = undefined;
  recordFirstReferenceSolves(
    () => step(schema, loaded.state, { path: '/count', value: 2 }),
    (incoming, facts) => {
      const { actual } = expectReferenceState(
        schema,
        incoming,
        facts,
        'rows created by the first Solve',
      );
      if (actual.kind !== 'solved')
        throw new Error('Expected complete solution');
      created = actual.lineageAdvances.flatMap((advance) =>
        advance.kind === 'created' ? [advance.instance.source.path] : [],
      );
    },
  );
  expect(created).toEqual([
    ['rows', 0],
    ['rows', 1],
  ]);
});
