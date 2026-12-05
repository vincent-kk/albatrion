import { expect, it } from 'vitest';

import type { State } from '../../../__tests__/step-reference/types';
import { calculateSolution } from '../utils/graph/calculateSolution';
import { generateSourceWitnesses } from './generateSourceWitnesses';
import { expectReferenceState } from './reference/expectReferenceState';
import { recordFirstReferenceSolves } from './reference/recordFirstReferenceSolves';

const { step } = await import('../../../__tests__/step-reference/step');

it('compares generated writes that distinguish published reads, allocation, and recursive lineage', () => {
  const seeds = Array.from({ length: 38 }, (_, index) => index * 10);
  const coverage = {
    forms: seeds.length,
    loads: 0,
    firstWrites: 0,
    union: 0,
    omitted: 0,
    growth: 0,
    created: 0,
    lineage: 0,
    inherited: 0,
  };
  const mismatches: Record<string, number> = {};
  const examples: string[] = [];
  for (const seed of seeds) {
    const { schema, operations } = generateSourceWitnesses(seed);
    let state: State | undefined;
    for (const { operation, witness } of operations) {
      const category = witness ?? 'load';
      const label = `source seed ${seed} ${category}`;
      let inherited = false;
      const recordMismatch = (error: unknown) => {
        mismatches[category] = (mismatches[category] ?? 0) + 1;
        if (examples.length < 6) examples.push(`${label}: ${String(error)}`);
      };
      state = recordFirstReferenceSolves(
        () => step(schema, state, operation),
        (incoming, facts) => {
          if (witness) coverage.firstWrites++;
          else coverage.loads++;
          try {
            const { input, actual } = expectReferenceState(
              schema,
              incoming,
              facts,
              label,
            );
            expect(calculateSolution(input, true), label).toEqual(actual);
            if (actual.kind !== 'solved') throw new Error('Expected solution');
            const read = (path: string) =>
              [...actual.view.fields.values()].find(
                ({ context }) => context.dataPath === path,
              );
            if (witness === 'union') {
              const raw = [...input.sources.values()].find(
                ({ path }) => path.at(-1) === 'choice',
              )?.value;
              expect(typeof raw).toBe('string');
              expect(read('/choice')?.output).toBe(Number(raw));
              expect(read('/observedChoice')?.output).toBe(Number(raw) + 1);
              coverage.union++;
            }
            if (witness === 'omitted') {
              expect(read('/empty')).toMatchObject({
                value: '',
                output: undefined,
              });
              expect(read('/observedEmpty')?.output).toBe('omitted');
              coverage.omitted++;
            }
            if (witness === 'growth') {
              const created = actual.lineageAdvances.filter(
                (advance) =>
                  advance.kind === 'created' &&
                  advance.instance.source.path[0] === 'rows',
              );
              expect(created).toHaveLength(1 + (seed % 3));
              coverage.growth++;
              coverage.created += created.length;
            }
          } catch (error) {
            recordMismatch(error);
          }
        },
        (incoming, facts) => {
          try {
            const { input, actual } = expectReferenceState(
              schema,
              incoming,
              facts,
              label + ' inherited',
            );
            expect(calculateSolution(input, true), label).toEqual(actual);
            expect(witness).toBe('lineage');
            expect(input.lineage.size).toBeGreaterThan(0);
            expect(
              input.provenance.some(
                ({ inheritedCounts, suppliedPaths }) =>
                  inheritedCounts.has(
                    '#/properties/trigger/controls/injectTo',
                  ) &&
                  suppliedPaths.some(
                    (path) => path.join('/') === 'tree/next/next/value',
                  ),
              ),
            ).toBe(true);
            expect(actual).toMatchObject({
              kind: 'solved',
              view: {
                output: { tree: { next: { next: { value: 2 + (seed % 9) } } } },
              },
            });
            coverage.inherited++;
            inherited = true;
          } catch (error) {
            recordMismatch(error);
          }
        },
      ).state;
      if (inherited) coverage.lineage++;
    }
  }
  console.log(
    'GENERATED_SOURCE_WITNESSES',
    JSON.stringify({ coverage, mismatches }),
  );
  expect(examples).toEqual([]);
  expect(coverage).toMatchObject({
    loads: seeds.length,
    firstWrites: seeds.length * 4,
    union: seeds.length,
    omitted: seeds.length,
    growth: seeds.length,
    lineage: seeds.length,
    inherited: seeds.length,
  });
});
