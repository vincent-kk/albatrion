import { expect, it } from 'vitest';

import type { GateChain } from '../../../../../../../structures/graph/types/graphAdmission';
import { matchesGateChain } from '../connectGates/matchesGateChain';

const outer: GateChain = ['#/outer', 'expression', 2, []];
const required: GateChain = ['#/own', 'expression', 0, [[true, outer]]];

it('accepts entry through another outer condition beyond the full negative prerequisite', () => {
  const parent: GateChain = ['#/branch', 'expression', 1, []];
  const entered: GateChain = ['#/outer', 'expression', 2, [[false, parent]]];
  expect(matchesGateChain(required, required)).toBe(true);
  expect(matchesGateChain(['#/own', 'expression', 0, [[true, entered]]], required)).toBe(true);
});

it('requires the same polarity, host distance, kind and authored site', () => {
  expect(matchesGateChain(['#/own', 'expression', 0, [[false, outer]]], required)).toBe(false);
  expect(matchesGateChain(['#/own', 'expression', 0, []], required)).toBe(false);
  for (const actual of [
    ['#/outer', 'expression', 1, []],
    ['#/outer', 'literal', 2, []],
    ['#/other', 'expression', 2, []],
  ] as const)
    expect(matchesGateChain(['#/own', 'expression', 0, [[true, actual]]], required)).toBe(false);
});
