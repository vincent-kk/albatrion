import { describe, expect, it } from 'vitest';

import type {
  BlueprintSchema,
  SchemaFragment,
} from '../../../structures/blueprint';
import { createUnionBranchActivity } from '../utils/route/createUnionBranchActivity';
import { isBelowOffBranch } from '../utils/route/isOffUnionBranchIssue/isBelowOffBranch';
import { createRoutingTree } from './fixtures/createRoutingTree';

const number = { type: 'number' };
const D = { $ref: '#/$defs/D' };
const branch = (kind: number, more: object = {}) => ({
  controls: { active: `./kind === ${kind}` },
  ...more,
});

/**
 * Open a form in which several fragments of `p` bring `D`, and read whether the declaration lies below a branch that is off:
 * for each fragment the blueprint makes of it, and for one that has the ways of all of them. The pieces of alternatives share one.
 */
function readBelow(allOf: object[], value: object) {
  const root = createRoutingTree({
    jsonSchema: {
      type: 'object',
      properties: {
        a: number,
        p: { type: 'object', properties: { kind: number, x: number }, allOf },
      },
      $defs: { D: { properties: { x: { minimum: 5 } } } },
    } as BlueprintSchema,
    defaultValue: value,
  });
  const host = root.__childrenByName__!.p!;
  const { fragments } = root.runtime.blueprint;
  const isActive = createUnionBranchActivity(root);
  const copies = fragments.filter(
    ({ schemaPath }) => schemaPath === '#/$defs/D',
  );
  const isBelow = (fragment: SchemaFragment) =>
    isBelowOffBranch(fragment, host, fragments, isActive);
  const ways = copies.flatMap((copy) => copy.ways);
  return {
    apart: copies.map(isBelow),
    merged: [ways, ways.slice().reverse()].map((each) =>
      isBelow({ ...copies[0], ways: each }),
    ),
  };
}

describe('a definition that several ways bring', () => {
  const union = { oneOf: [branch(1, D), branch(2)] };
  const beside = { controls: { active: '../a === 1' }, ...D };

  it('is below an off branch by the ways through it alone', () => {
    expect(readBelow([union, beside], { a: 0, p: { kind: 2, x: 1 } })).toEqual({
      apart: [true, false],
      merged: [false, false],
    });
  });

  it('is below an off branch while every way leads through one', () => {
    const other = { anyOf: [branch(2), branch(3, { allOf: [D] })] };
    expect(readBelow([union, other], { p: { kind: 2, x: 1 } })).toEqual({
      apart: [true],
      merged: [true, true],
    });
  });

  it('is below none while no branch of the union is chosen', () => {
    expect(readBelow([union, union], { p: { kind: 4, x: 1 } })).toEqual({
      apart: [false],
      merged: [false, false],
    });
  });
});
