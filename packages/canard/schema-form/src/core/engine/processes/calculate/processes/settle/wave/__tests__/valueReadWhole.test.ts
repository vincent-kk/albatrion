import { expect, it } from 'vitest';

import type { State } from '../../../../structures/state/types/state';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';

const DATE = new Date(0);

/** Tell whether the field below the object that holds a Date is live. */
function showsChild(state: State): boolean | undefined {
  const at = state.template.findIndex(
    (graph, id) => graph.pointer[state.local[id]!] === '/date/child',
  );
  return state.live[at];
}

it.each([
  ['no condition', {}],
  ['a condition on another field', { controls: { active: '../on === 1' } }],
])(
  'shows the fields of an object that holds a Date in a form with %s',
  (_, other) => {
    const engine = mount(
      compileForm({
        type: 'object',
        properties: {
          on: { type: 'number' },
          other: { type: 'number', ...other },
          date: { type: 'object', properties: { child: { type: 'number' } } },
        },
      }),
      { on: 1, date: DATE },
    );
    expect(showsChild(engine.state!)).toBe(true);
    run(engine, {
      kind: 'write',
      origin: 'call',
      mode: 'replace',
      target: { segments: ['on'] },
      value: 2,
    });
    expect(showsChild(engine.state!)).toBe(true);
  },
);
