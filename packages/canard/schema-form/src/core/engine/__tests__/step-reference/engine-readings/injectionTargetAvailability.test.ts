import { describe, expect, it } from 'vitest';

import { describeThrown } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/describeThrown';
import { startSceneRun } from '@/schema-form/core/__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { FormErrorCode } from '@/schema-form/errors';
import type { JSONSchema } from '@/schema-form/types';

import { step } from '../step';

interface TargetCase {
  name: string;
  entries: [string, string][];
  refusal?: { address: string; target: string };
  allowsExtras?: true;
  includesExtra?: true;
  loads?: true;
}

const cases: TargetCase[] = [
  {
    name: 'child of a scalar source',
    entries: [['../source/child', 'X']],
    refusal: { address: '../source/child', target: '/source/child' },
  },
  {
    name: 'undeclared sibling',
    entries: [['../absent', 'X']],
    refusal: { address: '../absent', target: '/absent' },
  },
  {
    name: 'undeclared sibling between two declared targets',
    entries: [
      ['../target', 'discard'],
      ['../absent', 'X'],
      ['../last', 'discard'],
    ],
    refusal: { address: '../absent', target: '/absent' },
  },
  {
    name: 'undeclared sibling when extras are allowed',
    entries: [['../absent', 'X']],
    refusal: { address: '../absent', target: '/absent' },
    allowsExtras: true,
  },
  {
    name: 'existing opaque value when extras are allowed',
    entries: [['../absent', 'X']],
    refusal: { address: '../absent', target: '/absent' },
    allowsExtras: true,
    includesExtra: true,
  },
  {
    name: 'undeclared sibling after a declared target at load',
    entries: [
      ['../target', 'discard'],
      ['../absent', 'X'],
    ],
    refusal: { address: '../absent', target: '/absent' },
    loads: true,
  },
  {
    name: 'declared child of a null object',
    entries: [
      ['../box/child', 'X'],
      ['../target', 'written alongside'],
    ],
  },
];

describe.each([{ parentPath: '' }, { parentPath: '/rows/1' }])(
  'injections from $parentPath/source',
  ({ parentPath }) => {
    it.each(cases)('validates $name before applying the return', (scenario) => {
      const row = {
        type: 'object',
        additionalProperties: scenario.allowsExtras ?? false,
        properties: {
          source: {
            type: 'string',
            controls: {
              injectTo: (value: unknown) =>
                value === 'A' ? scenario.entries : undefined,
            },
          },
          target: { type: 'string' },
          last: { type: 'string' },
          ...(!scenario.refusal && {
            box: {
              type: 'object',
              nullable: true,
              properties: {
                child: { type: 'string' },
                filled: { type: 'string', default: 'default' },
              },
            },
          }),
        },
      } satisfies JSONSchema;
      const isNested = parentPath !== '';
      const schema = isNested
        ? ({
            type: 'object',
            properties: { rows: { type: 'array', items: row } },
          } satisfies JSONSchema)
        : row;
      const initialRow = {
        source: scenario.loads ? 'A' : 'idle',
        ...(!scenario.loads && { target: 'kept first', last: 'kept last' }),
        ...(scenario.includesExtra && { absent: 'opaque' }),
        ...(!scenario.refusal && { box: null }),
      };
      const untouchedRow = {
        source: 'idle',
        ...(!scenario.refusal && { box: null }),
      };
      const initial = isNested
        ? { rows: [untouchedRow, initialRow] }
        : initialRow;
      const expectedRow = {
        ...initialRow,
        source: 'A',
        ...(!scenario.refusal && { target: 'written alongside' }),
      };
      const expected = isNested
        ? { rows: [untouchedRow, expectedRow] }
        : expectedRow;
      const sourcePath = parentPath + '/source';
      const { root, reports, thrownErrors } = startSceneRun(
        { schema },
        initial,
      );
      const origin = scenario.loads ? 'load' : 'write';
      let thrown = thrownErrors[0];
      if (!scenario.loads) {
        expect(thrownErrors).toEqual([]);
        const source = root.find(sourcePath);
        if (!source) throw new Error('Expected a live handler source');
        try {
          source.setValue('A');
        } catch (error) {
          thrown = 'write ' + describeThrown(error);
        }
      }

      expect(root.outputValue).toEqual(expected);
      const reference = (['kept', 'reverted'] as const).map(
        (neverLiveReactionWrites) => {
          const switches = { neverLiveReactionWrites };
          const loaded = step(
            schema,
            undefined,
            { kind: 'load', value: initial },
            switches,
          );
          return scenario.loads
            ? loaded
            : step(
                schema,
                loaded.state,
                { path: sourcePath, value: 'A' },
                switches,
              );
        },
      );
      for (const result of reference) expect(result.error).toBeUndefined();
      if (scenario.refusal) {
        const { address, target } = scenario.refusal;
        expect(thrown).toBe(origin + ' ' + FormErrorCode.InjectTargetMissing);
        expect(reports).toHaveLength(1);
        const report = {
          level: 'error',
          code: FormErrorCode.InjectTargetMissing,
          origin,
          path: parentPath + target,
          details: { cause: address, sourcePath },
        };
        expect(reports[0]).toMatchObject(report);
        for (const result of reference) {
          expect(result.readings.get('')?.output).toEqual(expected);
          expect(result.failures).toHaveLength(1);
          expect(result.failures?.[0]).toMatchObject(report);
        }
      } else {
        expect(thrown).toBeUndefined();
        expect(reports).toEqual([]);
        expect(root.find(parentPath + '/box')?.source).toBeNull();
        expect(root.find(parentPath + '/box/child')?.source).toBe('X');
        const promoted = {
          ...expectedRow,
          box: { child: 'X', filled: 'default' },
        };
        for (const result of reference) {
          expect(result.failures).toBeUndefined();
          expect(result.readings.get('')?.output).toEqual(
            isNested ? { rows: [untouchedRow, promoted] } : promoted,
          );
        }
      }
    });
  },
);
