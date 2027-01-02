import { describe, expect, it } from 'vitest';

import type { SettledOutcome } from '../../../../../structures/contract/types/operationOutcome';
import { compileForm, createEngineState } from './fixtures/createEngineState';
import { NUMBER, mount, run } from './fixtures/drawnInputs';

const compiled = compileForm({
  type: 'object',
  properties: {
    a: NUMBER,
    o: { type: 'object', properties: { p: NUMBER, q: NUMBER } },
  },
} as Parameters<typeof compileForm>[0]);

// The touched addresses are read before the operation begins, also when no field has a reading yet.
describe.each([
  ['the first input of a form', () => createEngineState(compiled)],
  ['a later input', () => mount(compiled, { a: 1, o: { p: 1 } })],
])('a merge as %s', (_, open) => {
  it.each([
    [
      [],
      { a: 2, o: { q: 3, m: { n: 4 } } },
      { a: 2, o: { q: 3, m: { n: 4 } } },
      ['/ part', '/a', '/o part', '/o/q', '/o/m part', '/o/m/n'],
    ],
    [['o'], { q: 3 }, { o: { q: 3 } }, ['/o part', '/o/q']],
  ])(
    'at %j touches what the patch names',
    (segments, value, shown, touched) => {
      const form = open();
      const outcome = run(form, {
        kind: 'write',
        target: { segments },
        mode: 'merge',
        origin: 'call',
        value,
      }) as SettledOutcome;
      expect(form.readings.get(0)!.output).toMatchObject(shown);
      expect(
        outcome.touches.map(
          (touch) =>
            '/' + touch.segments.join('/') + (touch.isWhole ? '' : ' part'),
        ),
      ).toEqual(touched);
    },
  );
});
