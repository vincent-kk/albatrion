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
  it('fails after 1,024 waves and names what changed in the last one', () => {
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
      iterations: 1024,
    });
    // Nothing of the input stays, not even the field beside the cycle.
    expect(root.outputValue).toEqual({ a: 0, b: 0 });
    applyInput(root, { set: ['/c', 2] });
    expect(root.outputValue).toEqual({ a: 0, b: 0, c: 2 });
    expect(root.diagnostics?.status).toBe('stable');
  });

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
    // The wave after the last allowed one runs its rules and ends the input.
    expect(inject).toHaveBeenCalledTimes(1025);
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
