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

it.each(Object.keys(FORMS))(
  'keeps the properties a form starts with through its inputs: %s',
  (name) => {
    const engineState = mount(compileForm(FORMS[name]!), LOADS[1]);
    const { state } = engineState as { state: State };
    const keys = Object.keys(state);
    const random = createRandom(7);
    for (let count = 0; count < 30; count++) {
      run(engineState, drawInput(engineState, random));
      expect(engineState.state).toBe(state);
      expect(Object.keys(state)).toEqual(keys);
    }
  },
);
