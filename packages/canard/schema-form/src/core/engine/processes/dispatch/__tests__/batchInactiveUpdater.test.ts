import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../foundations/types/state';
import { WriteOption } from '../../../foundations/types/value';

it.each([
  { path: '/o', isLoaded: true },
  { path: '', isLoaded: true },
  { path: '/o', isLoaded: false },
  { path: '', isLoaded: false },
])(
  'gives the updater at $path a written undeclared key but no hidden source (loaded: $isLoaded)',
  ({ path, isLoaded }) => {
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
        defaultValue: isLoaded ? { o: { n: 'entry' } } : {},
        validationMode: ValidationMode.None,
      });
      let seen: unknown;
      const calls = () => {
        if (!isLoaded) root.setValue({ o: { n: 'entry' } }, WriteOption.Merge);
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
    const shown = { o: { n: 'entry' } };
    expect(sequential).toEqual(
      isLoaded
        ? {
            seen: {},
            value: {},
            // An empty form value leaves the object out, which clears it with the source it keeps hidden.
            retained: path ? [{ path: '/o/n', value: 'entry' }] : [],
          }
        : { seen: path ? shown.o : shown, value: shown, retained: [] },
    );
    expect(run(true)).toEqual(sequential);
  },
);
