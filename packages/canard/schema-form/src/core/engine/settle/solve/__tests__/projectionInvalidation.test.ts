import { expect, it, vi } from 'vitest';

import { solve } from '../solve';
import * as invalidation from '../utils/projection/discardProjectionRecipe';
import { hasOpaqueAncestor } from '../utils/projection/hasOpaqueAncestor';
import { ensureProjectionRecipes } from '../utils/projection/projectField/ensureProjectionRecipes';
import { makeSolveInput } from './makeSolveInput';

it('discards the projection after an opaque flip suppresses an already decided gate', () => {
  const schema = {
    type: 'object',
    properties: {
      p: {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            controls: { active: './ === undefined || ./ > 0' },
          },
        },
      },
    },
    allOf: [
      {
        controls: { active: './p/x !== undefined' },
        properties: { p: { options: { terminal: true } } },
      },
    ],
  };
  const { discardProjectionRecipe } = invalidation;
  const wasReusable: boolean[] = [];
  const discard = vi
    .spyOn(invalidation, 'discardProjectionRecipe')
    .mockImplementation((state, previous) => {
      wasReusable.push(ensureProjectionRecipes(state.computed).has(previous));
      discardProjectionRecipe(state, previous);
    });
  try {
    const result = solve(makeSolveInput(schema, { p: { x: 2 } }));
    expect(result.kind).toBe('solved');
    expect(discard).toHaveBeenCalledTimes(1);
    expect(wasReusable).toEqual([true]);
    const call = discard.mock.calls[0];
    if (!call)
      throw new Error(
        'Expected the suppressed decision to invalidate its reading',
      );
    const [state, previous] = call;
    expect(hasOpaqueAncestor(previous, '/p/x')).toBe(true);
    expect(ensureProjectionRecipes(state.computed).has(previous)).toBe(false);
    if (result.kind !== 'solved')
      throw new Error('Expected a complete solution');
    expect(result.view.output).toEqual({ p: { x: 2 } });
  } finally {
    discard.mockRestore();
  }
});
