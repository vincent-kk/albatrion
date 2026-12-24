import { describe, expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import { type FieldNode, setContext } from '@/schema-form/core/surface';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** A path spells the names `*`, `@`, `.` and `..` with percent signs, because the plain ones are operators. */
describe('a field named like a path operator', () => {
  it.each([
    ['*', '%2A'],
    ['@', '%40'],
    ['.', '%2E'],
    ['..', '%2E%2E'],
  ])(
    'is read by a formula and a condition under its spelling (%s)',
    (name, spelling) => {
      const schema: AuthoredSchema = {
        type: 'object',
        properties: {
          [name]: number,
          next: { ...number, controls: { derived: `../${spelling} + 1` } },
          shown: { ...number, controls: { active: `../${spelling} === 1` } },
        },
      };
      const { outputs } = replayInputs(schema, { [name]: 1, shown: 3 }, [
        { set: ['/' + spelling, 5] },
      ]);
      expect(outputs).toEqual([
        { [name]: 1, next: 2, shown: 3 },
        { [name]: 5, next: 6 },
      ]);
    },
  );

  it('reads the undeclared key with that name and not the one with its spelling', () => {
    const schema: AuthoredSchema = {
      type: 'object',
      properties: { next: { ...number, controls: { derived: '../%2A + 1' } } },
    };
    const { outputs } = replayInputs(schema, { '*': 1, '%2A': 10 }, []);
    expect(outputs[0]).toEqual({ '*': 1, '%2A': 10, next: 2 });
  });
});

describe('the operator @', () => {
  /** The value `read` takes from the path, by where `read` stands: `step` of the context, or 0 without one. */
  const open = (path: string, isNested: boolean) => {
    const read = {
      ...number,
      controls: { derived: `(${path} || { step: 0 }).step` },
    };
    const root = nodeFromJSONSchema({
      jsonSchema: {
        type: 'object',
        properties: {
          '@': number,
          below: {
            type: 'object',
            properties: { '@': number, ...(isNested && { read }) },
          },
          ...(!isNested && { read }),
        },
      },
      defaultValue: { '@': 1, below: { '@': 2 } },
      context: { step: 7 },
    }) as FieldNode;
    return {
      root,
      value: () => root.find(isNested ? '/below/read' : '/read')!.value,
    };
  };

  it.each([
    ['@', false],
    ['@', true],
    ['(../@)', false],
    ['(../../@)', true],
    ['(/@)', true],
    ['(../below/../@)', false],
  ])(
    'reads the whole context alone or right below the root (%s, nested: %s)',
    (path, isNested) => {
      const { root, value } = open(path, isNested);
      expect(value()).toBe(7);
      setContext(root, { step: 8 });
      expect(value()).toBe(8);
    },
  );

  it.each([
    ['(../@)', true],
    ['(./@)', false],
    ['(/below/@)', false],
  ])('reads nothing anywhere else (%s, nested: %s)', (path, isNested) => {
    expect(open(path, isNested).value()).toBe(0);
  });
});
