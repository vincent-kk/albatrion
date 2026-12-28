import { expect, it } from 'vitest';

import {
  compileForm,
  createEngineState,
} from '../../operate/utils/__tests__/fixtures/createEngineState';
import { operate } from '../../operate/utils/operate';

const NUMBER = { type: 'number' };

it('marks the keys an object owns in a moved row as they are taken, so the way back marks no record the form holds', () => {
  const form = createEngineState(
    compileForm({
      type: 'object',
      properties: {
        l: {
          type: 'array',
          prefixItems: [
            {
              type: 'object',
              properties: { o: { type: 'object', properties: { p: NUMBER } } },
            },
          ],
          items: { type: 'object', properties: { k: NUMBER } },
        },
      },
    } as Parameters<typeof compileForm>[0]),
  );
  const services = { context: undefined, initialData: undefined };
  operate(form, services, {
    kind: 'load',
    scope: 'mount',
    value: { l: [{ o: { p: 1, z: 2 } }] },
  });
  operate(form, services, {
    kind: 'array',
    target: { segments: ['l'] },
    verb: { kind: 'insert', index: 0, value: {} },
  });
  const { ownRecords, unplaced } = form.state!;
  // The items after the prefix declare no `o`, so the original waits at the row.
  const waiting = unplaced.find((portion) => portion?.kind === 'object');
  const portion =
    waiting?.kind === 'object' ? waiting.fields.get('o') : undefined;
  const own = portion?.kind === 'object' ? portion.own : undefined;
  expect(own).toEqual({ z: 2 });
  expect(ownRecords.has(own!)).toBe(true);
});
