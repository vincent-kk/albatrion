import { expect, it } from 'vitest';

import { createDispatchTree } from '../../../../../__tests__/fixtures/createDispatchTree';
import { dispatchMount, dispatchSetValue } from '../../../../dispatch';

/**
 * Run one public write and return the message it raised, if any.
 * @param write - Public write to run
 * @returns The raised error as text, or undefined when the write raised nothing
 */
const raisedBy = (write: () => void): string | undefined => {
  try {
    write();
  } catch (error) {
    return String(error);
  }
  return undefined;
};

it('keeps the published schema of an unchanged conflicting field and reports its conflict once', () => {
  const { root } = createDispatchTree({
    type: 'object',
    properties: { on: { type: 'boolean' }, counter: { type: 'number' } },
    allOf: [
      {
        controls: { active: './on' },
        properties: { v: { type: 'number' } },
      },
      {
        controls: { active: './on' },
        properties: { v: { type: 'string' } },
      },
    ],
  });
  dispatchMount(root, { on: false, counter: 0 });
  expect(
    raisedBy(() => dispatchSetValue(root.__childrenByName__!.on, true)),
  ).toBe('SCHEMA_FORM_ERROR: Active declarations conflict at /v');
  const conflicting = root.__childrenByName__!.v;
  const published = conflicting.__schema__;
  expect(published.hasTypeConflict).toBe(true);
  expect(
    raisedBy(() => dispatchSetValue(root.__childrenByName__!.counter, 1)),
  ).toBeUndefined();
  expect(root.__childrenByName__!.v).toBe(conflicting);
  expect(conflicting.__schema__).toBe(published);
});
