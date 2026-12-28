import { expect, it } from 'vitest';

import type { State } from '../../../../../structures/state/types/state';
import { compileForm } from './fixtures/createEngineState';
import {
  FORMS,
  LOADS,
  createRandom,
  drawInput,
  mount,
  run,
} from './fixtures/drawnInputs';

/**
 * Keep the injection state of every operation with the properties it began with. An operation drops it at its end.
 * @param state - The mounted state, which notes each injection state it receives from now on.
 * @returns The injection states by identity, filled as operations run.
 */
const noteInjections = (state: State) => {
  const noted = new Map<object, string[]>();
  let held = state.injections;
  Object.defineProperty(state, 'injections', {
    enumerable: true,
    get: () => held,
    set(next: State['injections']) {
      held = next;
      if (next) noted.set(next, Object.keys(next));
    },
  });
  return noted;
};

it.each(Object.keys(FORMS))(
  'keeps the properties a form starts with through its inputs: %s',
  (name) => {
    const engineState = mount(compileForm(FORMS[name]!), LOADS[1]);
    const { state } = engineState as { state: State };
    const keys = Object.keys(state);
    const injections = noteInjections(state);
    const random = createRandom(7);
    for (let count = 0; count < 30; count++) {
      run(engineState, drawInput(engineState, random));
      expect(engineState.state).toBe(state);
      expect(Object.keys(state)).toEqual(keys);
    }
    expect(injections.size > 0).toBe(Boolean(state.graph.injectionFacts));
    for (const [held, started] of injections)
      expect(Object.keys(held)).toEqual(started);
  },
);
