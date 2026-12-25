import { expect, it } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import { compileForm } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

const write = (key: string, value: unknown): OperationInput => ({
  kind: 'write',
  target: { segments: [key] },
  mode: 'replace',
  origin: 'call',
  value,
});

// A lifetime never gets the number of an ended one, so what is kept by number has to be dropped with it.
it('keeps nothing for the fields that left, however often fields come and go', () => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        on: NUMBER,
        o: {
          type: 'object',
          properties: { a: NUMBER, b: NUMBER },
          controls: { active: '../on === 1' },
        },
        rows: {
          type: 'array',
          items: { type: 'object', properties: { a: NUMBER } },
        },
      },
    }),
    { on: 1, o: { a: 1, b: 2 }, rows: [{ a: 1 }] },
  );
  const countHeld = () => {
    const { idOf, readings, sourcePairs, assembled, staleSources, departed } =
      form;
    return [idOf, readings, sourcePairs, assembled, staleSources]
      .map(({ size }) => size)
      .concat(departed.length);
  };
  const comeAndGo = (times: number) => {
    for (let count = 0; count < times; count++) {
      run(form, write('on', 0));
      run(form, write('rows', []));
      run(form, write('on', 1));
      run(form, write('rows', [{ a: count }, { a: 2 }]));
    }
  };
  comeAndGo(2);
  const held = countHeld();
  comeAndGo(50);
  expect(countHeld()).toEqual(held);
});
