import { describe, expect, it, vi } from 'vitest';

import type { FieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import type { AuthoredSchema } from '../../../../../../foundations/types/jsonSchema';
import { type Input, applyInput, replayInputs } from './fixtures/replayInputs';

const number = { type: 'number' } as const;

/** Apply an input that must fail, and read what the error reports. */
function fail(root: FieldNode, input: Input) {
  try {
    applyInput(root, input);
  } catch (error) {
    const { code, details } = error as {
      code: string;
      details: Record<string, unknown>;
    };
    expect(code).toBe(FormErrorCode.BudgetExceeded);
    return details;
  }
  throw new Error('Expected the input to fail');
}

describe('an input that never settles', () => {
  it('ends when a list keeps growing because of itself', () => {
    const inject = (rows: unknown) =>
      Array.isArray(rows) && rows.length > 0
        ? { '/rows': [...rows, { a: 1 }] }
        : undefined;
    const row = {
      type: 'object',
      properties: {
        a: number,
        b: { ...number, controls: { derived: '../a' } },
      },
    };
    const { root } = replayInputs(
      {
        type: 'object',
        properties: {
          rows: { type: 'array', items: row, controls: { inject } },
        },
      } as AuthoredSchema,
      { rows: [] },
      [],
    );
    expect(fail(root, { push: ['/rows', { a: 1 }] })).toMatchObject({
      phase: 'wave',
    });
    expect(root.outputValue).toEqual({});
  }, 60_000);

  it('fails soon after 1,024 waves and names what changed in the last one', () => {
    const { root } = replayInputs(
      {
        type: 'object',
        properties: {
          a: { ...number, controls: { derived: '../b + 1' } },
          b: { ...number, controls: { derived: '../a + 1' } },
          c: number,
        },
      },
      { a: 0, b: 0 },
      [],
    );
    expect(fail(root, { merge: { a: 5, c: 1 } })).toMatchObject({
      phase: 'wave',
      cause: 'waveLimit',
      participants: [
        {
          kind: 'derived',
          path: '/b',
          schemaPath: '#/properties/b/controls/derived',
        },
      ],
    });
    expect(root.diagnostics).toMatchObject({
      status: 'degraded',
      exceededBudget: 'wave',
      // Two more waves reach the two rules once each; the third finds nothing new.
      iterations: 1026,
    });
    // Nothing of the input stays, not even the field beside the cycle.
    expect(root.outputValue).toEqual({ a: 0, b: 0 });
    applyInput(root, { set: ['/c', 2] });
    expect(root.outputValue).toEqual({ a: 0, b: 0, c: 2 });
    expect(root.diagnostics?.status).toBe('stable');
  });

  it.each([
    [1, 1028],
    [8, 1035],
  ])(
    'goes on for one wave for each of %i rows, not for the answers they take from their place',
    (count, waves) => {
      const active = (condition: string) => ({
        controls: { active: condition },
      });
      // The rows hide themselves, and show again as soon as nobody can read them.
      const { root } = replayInputs(
        {
          type: 'object',
          properties: {
            rows: {
              type: 'array',
              items: { type: 'object', properties: { v: number } },
              ...active('/rows/0/v !== 2'),
            },
            g: { ...number, default: 5, ...active('/rows/0 === undefined') },
            read: { ...number, controls: { derived: '/g' } },
          },
        } as AuthoredSchema,
        { rows: Array.from({ length: count }, () => ({ v: 1 })) },
        [],
      );
      expect(fail(root, { set: ['/rows/0/v', 2] }).phase).toBe('wave');
      expect(root.diagnostics?.iterations).toBe(waves);
    },
  );

  it('calls a handler once per wave', () => {
    const inject = vi.fn((value: unknown) =>
      typeof value === 'number' && value > 0 ? { '': value + 1 } : undefined,
    );
    const { root } = replayInputs(
      {
        type: 'object',
        properties: { n: { ...number, controls: { inject } } },
      },
      { n: 0 },
      [],
    );
    inject.mockClear();
    fail(root, { set: ['/n', 1] });
    // One wave past the limit reaches the handler, and the next one reaches it again.
    expect(inject).toHaveBeenCalledTimes(1026);
    expect(root.outputValue).toEqual({ n: 0 });
  });

  it('names every condition of a form whose fields switch each other', () => {
    const count = 64;
    const properties: Record<string, object> = { on: number };
    for (let index = 0; index < count; index++)
      properties['f' + index] = {
        ...number,
        default: 1,
        controls: {
          active: `../on === 1 && ../f${(index + 1) % count} === undefined`,
        },
      };
    const { root } = replayInputs(
      { type: 'object', properties } as AuthoredSchema,
      { on: 0 },
      [],
    );
    const { participants, phase } = fail(root, { set: ['/on', 1] });
    expect(phase).toBe('wave');
    expect(participants).toHaveLength(count);
    expect(root.outputValue).toEqual({ on: 0 });
  });
});

describe('a form that grows past the structure limit', () => {
  it('keeps nothing of a list with more rows than it may show', () => {
    const { root } = replayInputs(
      {
        type: 'object',
        properties: { rows: { type: 'array', items: number } },
      },
      { rows: [1] },
      [],
    );
    const rows = Array.from({ length: 1_000_001 }, () => 1);
    expect(fail(root, { set: ['/rows', rows] })).toMatchObject({
      phase: 'structure',
      cause: 'structureLimit',
    });
    expect(root.outputValue).toEqual({ rows: [1] });
  });
});
