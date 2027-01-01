// filid:contract owned-inline-differential
import { describe, expect, it } from 'vitest';

import { default as headFixture } from '@/schema-form/core/engine/__tests__/fixtures/ownedInlineHead.json';

import { expectLiteralConditionCapture } from '../../../__tests__/fixtures/expectLiteralConditionCapture';
import { expectMixedBranchesCapture } from '../../../__tests__/fixtures/expectMixedBranchesCapture';
import { expectOpenOptionsCapture } from '../../../__tests__/fixtures/expectOpenOptionsCapture';
import { expectPieceWatchCapture } from '../../../__tests__/fixtures/expectPieceWatchCapture';
import { expectRecursiveBlueprint } from './fixtures/expectRecursiveBlueprint';
import { expectRecursiveList } from './fixtures/expectRecursiveList';
import type { BlueprintSchema } from '../../../structures/blueprint';
import { captureOwnedInlineObservables } from './fixtures/captureOwnedInlineObservables';
import { readExpectedBlueprint } from './fixtures/readExpectedBlueprint';
import {
  hasSharedTarget,
  joinTargets,
  separateTargets,
} from './fixtures/separateTargets';
import { blueprint } from '../compile';

/** Pinned graphs and diagnostics, including the invalid child of a branch union. */
const baseline: {
  head: string;
  corpus: number;
  edges: number;
  cases: { label: string; schema: BlueprintSchema; captures: unknown[] }[];
} = headFixture as {
  head: string;
  corpus: number;
  edges: number;
  cases: { label: string; schema: BlueprintSchema; captures: unknown[] }[];
};

describe('owned-inline HEAD differential', () => {
  it('preserves pinned graphs and accepts the open-options, literal-condition, fragment-watch and mixed-branch cases with collection off and on', () => {
    expect(baseline.head).toBe('baf4cacb647ad3de7dbff7c232efddf55b0bc546');
    expect(baseline.corpus).toBe(14);
    expect(baseline.edges).toBe(45);
    expect(baseline.cases).toHaveLength(59);
    for (const sample of baseline.cases) {
      for (let collect = 0; collect < 2; collect++) {
        const schema = separateTargets(
          sample.label,
          structuredClone(sample.schema),
        );
        const before = structuredClone(schema);
        if (
          sample.label === '89C-03-edge-23' ||
          sample.label === '89C-03-edge-24'
        ) {
          expectRecursiveBlueprint(schema, collect === 1);
        } else if (sample.label === '89C-03-edge-25') {
          expectRecursiveList(schema, collect === 1);
        } else {
          const actual = joinTargets(
            sample.label,
            captureOwnedInlineObservables(schema, collect === 1),
          );
          if (sample.label === '89C-03-edge-28') expectOpenOptionsCapture(actual);
          else if (sample.label === '89C-03-edge-13') expectLiteralConditionCapture(actual);
          else if (sample.label === '89C-03-edge-36') expectPieceWatchCapture(actual);
          else if (sample.label === '89C-03-edge-12') expectMixedBranchesCapture(actual);
          else
            expect(actual, `${sample.label}: collect=${collect}`).toEqual(
              readExpectedBlueprint(sample.label, sample.captures[collect]),
            );
        }
        expect(schema, sample.label).toEqual(before);
      }
    }
  });

  it('has one declaration for a definition that two branches of a field refer to', () => {
    const shared = baseline.cases.filter(({ label }) => hasSharedTarget(label));
    expect(shared).toHaveLength(2);
    for (const { label, schema } of shared)
      for (const { declarations } of blueprint(structuredClone(schema)).nodes) {
        const paths = declarations.map(({ schemaPath }) => schemaPath);
        expect(paths, label).toEqual([...new Set(paths)]);
      }
  });
});
