import { isDeepStrictEqual } from 'node:util';
import { expect, it } from 'vitest';

import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import { mount, NUMBER, run } from '../../operate/utils/__tests__/fixtures/drawnInputs';

/**
 * A condition that turns an output setting of a list on or off gives every row of it a new reading, although no value of a
 * row changes. No output tells when such a reading is not made again, so the lists of the outcome are looked at themselves.
 * The form is `position-review/options-0-0` of the answered ones.
 */
const absent = (active: string) => ({ ...NUMBER, default: 99, controls: { active } });
const FORM = {
  type: 'object',
  properties: {
    on: NUMBER,
    d: {
      type: 'array',
      items: {
        type: 'object',
        properties: { x: NUMBER },
        allOf: [{ controls: { active: '/on === 1' }, options: { omitEmpty: true } }],
      },
      allOf: [{ controls: { active: '/on === 2' }, options: { omitTrailingEmpty: true } }],
    },
    g0: absent('/d/0 === undefined'),
    g1: absent('/d/0/x === 5'),
    g2: absent('/d/1 === undefined'),
    g3: absent('/d/1/x === 5'),
    g4: absent('/d/0/l/0 === 5'),
  },
};
const ROWS = ['/', '/on', '/d', '/d/0', '/d/1'];

it('lists the rows whose setting changed, and every reading that is another one', () => {
  const form = mount(compileForm(FORM as Parameters<typeof compileForm>[0]), {
    on: 0,
    d: [{}, {}],
  });
  const address = (ref: number) => '/' + form.readings.get(ref)!.segments.join('/');
  const listed = [1, 2, 0, 2, 1].map((value) => {
    const before = new Map([...form.readings].map(([ref, reading]) => [ref, { ...reading }]));
    const outcome = run(form, {
      kind: 'write',
      origin: 'call',
      mode: 'replace',
      target: { segments: ['on'] },
      value,
    });
    if (outcome.kind !== 'settled') throw new Error(outcome.kind);
    const changed = [...before.keys()].filter(
      (ref) =>
        form.readings.has(ref) &&
        !isDeepStrictEqual(before.get(ref), { ...form.readings.get(ref)! }),
    );
    const { readingChanges } = outcome;
    expect([...readingChanges].sort((left, right) => left - right)).toEqual(
      changed.sort((left, right) => left - right),
    );
    return readingChanges.map(address);
  });
  expect(listed).toEqual([ROWS, ROWS, ROWS, ROWS, ROWS]);
});
