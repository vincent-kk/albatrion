import { describe, expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { createSeedSampler } from '../fixtures/createSeedSampler';
import {
  GATE_KINDS,
  GATE_POSITIONS,
  generateOracleCase,
} from './fixtures/generateOracleCase';
import { type OracleResult, runOracleCase } from './fixtures/runOracleCase';
import type { OracleCase } from './fixtures/types';

/*
 * The gate binding oracle: after the load and after every step, a generated form reads as a
 * fresh form loaded with its stored sources. A one-direction mismatch is a failure of the property;
 * a cyclic form must still settle or throw the budget error, and its mismatches are recorded apart.
 * A fresh load receives the raw terminal source even when the output uses a placeholder.
 */

/** Last seed of the full range. */
const TOTAL = 3000;

/** Codes a run may throw; only forms with a computed read throw a code other than the budget error (not reduced yet). */
const ALLOWED_THROWN = [
  FormErrorCode.BudgetExceeded,
  FormErrorCode.ExpressionThrew,
  FormErrorCode.MultipleErrors,
];

const CLASSES = GATE_KINDS.flatMap((gate) =>
  GATE_POSITIONS.map((position) => `${gate}/${position}`),
);
const sampler = createSeedSampler(TOTAL, CLASSES, 1);

/** One generated case with what its run showed. */
interface OracleRun {
  oracleCase: OracleCase;
  result: OracleResult;
}

/** The seeds of `runs` that differ from a fresh load, with their first mismatch for the failure message. */
const listMismatches = (runs: readonly OracleRun[]) =>
  runs
    .filter(({ result }) => result.mismatches.length > 0)
    .map(({ oracleCase, result }) => ({
      seed: oracleCase.seed,
      first: result.mismatches[0],
    }));

describe('gate binding oracle', () => {
  it(`generated forms read as a fresh load after every step (${sampler.label})`, () => {
    const runs: OracleRun[] = [];
    for (let seed = 1; sampler.has(seed); seed++) {
      const oracleCase = generateOracleCase(seed);
      if (!sampler.accept(oracleCase.sampleClass)) continue;
      runs.push({ oracleCase, result: runOracleCase(oracleCase) });
    }
    expect(sampler.shortfall()).toEqual([]);
    const oneDirection = listMismatches(
      runs.filter(({ oracleCase }) => !oracleCase.isCyclic),
    );
    expect(
      oneDirection.map(({ seed }) => seed),
      JSON.stringify(oneDirection),
    ).toEqual([]);
    const cyclic = listMismatches(
      runs.filter(({ oracleCase }) => oracleCase.isCyclic),
    );
    expect(
      cyclic.map(({ seed }) => seed),
      JSON.stringify(cyclic),
    ).toEqual([]);
    const unexpectedThrows = runs.flatMap(({ oracleCase, result }) =>
      result.thrown
        .filter(
          (thrown) =>
            !ALLOWED_THROWN.some((code) => thrown.endsWith(code)) ||
            (oracleCase.read !== 'computed' &&
              !thrown.endsWith(FormErrorCode.BudgetExceeded)),
        )
        .map((thrown) => `${oracleCase.seed} ${thrown}`),
    );
    expect(unexpectedThrows).toEqual([]);
  }, 300_000);
});
