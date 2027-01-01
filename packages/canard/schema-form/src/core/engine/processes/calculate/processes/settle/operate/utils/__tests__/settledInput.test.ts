import { describe, expect, it } from 'vitest';

import { listRecordLeft } from '../../../../../__tests__/fixtures/captureForm/listRecordLeft';
import { compileForm } from './fixtures/createEngineState';
import {
  FORMS,
  LOADS,
  NUMBER,
  createRandom,
  drawInput,
  mount,
  run,
} from './fixtures/drawnInputs';

describe('an input that settles', () => {
  it.each(Object.entries(FORMS))(
    'leaves nothing to do in a form with %s',
    (_, schema) => {
      const compiled = compileForm(schema);
      for (const [seed, load] of LOADS.entries()) {
        const random = createRandom(seed + 1);
        const form = mount(compiled, load);
        for (let step = 0; step < 100; step++) {
          expect(listRecordLeft(form.state!), 'step ' + step).toEqual([]);
          run(form, drawInput(form, random));
        }
      }
    },
  );

  /** `d` shows a number while `on` is 2 and a list while it is 1, so the number holds a source only the list has rows for. */
  it.each([
    ['an empty list, then an empty object', [], {}],
    ['a list with a row, then an object with a key', [3], { k: 1 }],
    ['an empty list, then a number', [], 4],
  ])(
    'leaves nothing to do where a number appears with %s',
    (_, first, second) => {
      const declare = (on: number, d: object) => ({
        controls: { active: `/on === ${on}` },
        properties: { d },
      });
      const form = mount(
        compileForm({
          type: 'object',
          properties: { on: NUMBER },
          allOf: [
            declare(1, { type: 'array', items: NUMBER }),
            declare(2, NUMBER),
          ],
        }),
        {},
      );
      for (const value of [
        { on: 2, d: first },
        { on: 1, d: second },
      ]) {
        run(form, {
          kind: 'write',
          target: { segments: [] },
          mode: 'merge',
          origin: 'call',
          value,
        });
        expect(listRecordLeft(form.state!)).toEqual([]);
        expect(form.readings.get(0)?.output).toStrictEqual({ on: value.on });
      }
    },
  );
});
