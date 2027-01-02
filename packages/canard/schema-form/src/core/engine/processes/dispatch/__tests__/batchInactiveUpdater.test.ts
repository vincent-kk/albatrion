import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../foundations/types/state';
import { WriteOption } from '../../../foundations/types/value';

/** How `o` got `n`, whose value belongs to a hidden field unless the object was there before the write. */
const hidden = { o: { n: 'entry' } };
it.each([
  { title: 'loaded', path: '/o', initial: hidden, isKey: false },
  { title: 'loaded', path: '', initial: hidden, isKey: false },
  { title: 'arriving', path: '/o', initial: {}, isKey: false },
  { title: 'arriving', path: '', initial: {}, isKey: false },
  { title: 'present', path: '/o', initial: { o: {} }, isKey: true },
  { title: 'present', path: '', initial: { o: {} }, isKey: true },
])(
  'gives the updater at $path a written undeclared key but no hidden source ($title object)',
  ({ path, initial, isKey }) => {
    const run = (batched: boolean) => {
      const root = nodeFromJSONSchema({
        jsonSchema: {
          type: 'object',
          properties: {
            o: {
              type: 'object',
              properties: {
                n: { type: 'string', controls: { active: false } },
              },
            },
          },
        },
        defaultValue: initial,
        validationMode: ValidationMode.None,
      });
      let seen: unknown;
      const calls = () => {
        if (initial !== hidden) root.setValue(hidden, WriteOption.Merge);
        (path ? root.find(path)! : root).setValue((value: unknown) => {
          seen = value;
          return value;
        });
      };
      if (batched) root.batch(calls);
      else calls();
      return { seen, value: root.value, retained: root.inactiveValues };
    };
    const sequential = run(false);
    expect(sequential).toEqual(
      isKey
        ? { seen: path ? hidden.o : hidden, value: hidden, retained: [] }
        : {
            seen: {},
            value: {},
            // An empty form value leaves the object out, which clears it with the source it keeps hidden.
            retained: path ? [{ path: '/o/n', value: 'entry' }] : [],
          },
    );
    expect(run(true)).toEqual(sequential);
  },
);
