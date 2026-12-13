import { expect, it, vi } from 'vitest';

import { createDispatchTree } from '../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../../write';

const solutions = vi.hoisted(() => ({ count: 0, depth: 0 }));

vi.mock('../../solve', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../solve')>();
  return {
    solve: (...input: Parameters<typeof actual.solve>) => {
      solutions.count++;
      solutions.depth++;
      try {
        return actual.solve(...input);
      } finally {
        solutions.depth--;
      }
    },
  };
});

// Under decisions.md "Flags are computed only when what they read changed": the later
// Solves of the write read an unchanged `kind`, so only the first calls the flag.
it('evaluates a flag expression only in the Solve whose read changed and never while publishing', () => {
  const schema = {
    type: 'object',
    properties: {
      kind: { type: 'string' },
      extra: {
        type: 'string',
        default: 'filled',
        controls: { active: '../kind === "on"' },
      },
      flagged: { type: 'string', controls: { visible: '@.see(../kind)' } },
    },
  } as const;
  const calls = { inSolve: 0, elsewhere: 0 };
  const { root } = createDispatchTree(schema);
  root.runtime.context = {
    see: (kind: unknown) => {
      if (solutions.depth > 0) calls.inSolve++;
      else calls.elsewhere++;
      return kind !== 'hidden';
    },
  };
  dispatchMount(root, { kind: 'off' });
  const { kind, flagged, extra } = root.__childrenByName__ ?? {};
  if (!kind || !flagged) throw Error('Expected the live fields');
  expect(extra).toBeUndefined();
  solutions.count = 0;
  calls.inSolve = 0;
  dispatchSetValue(kind, 'on');
  expect(root.__childrenByName__?.extra?.__value__).toBe('filled');
  expect(solutions.count).toBeGreaterThan(1);
  expect(calls).toEqual({ inSolve: 1, elsewhere: 0 });
  expect(flagged.isVisible).toBe(true);
  dispatchSetValue(kind, 'hidden');
  expect(flagged.isVisible).toBe(false);
  expect(calls.elsewhere).toBe(0);
});
