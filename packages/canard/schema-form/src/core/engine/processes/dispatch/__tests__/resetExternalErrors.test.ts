import { expect, it } from 'vitest';

import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';
import {
  type FieldNode,
  FieldNodeEventType,
  applyFieldNodeFormErrors,
  batchFieldNodeLoad,
  reloadFieldNodeForm,
} from '@/schema-form/core/surface';

const issue = { dataPath: '/rows/1', message: 'X' };
/** A form whose second row holds an error that the form was given as well. */
const openRows = () => {
  const root = nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: { rows: { type: 'array', items: { type: 'number' } } },
    },
    defaultValue: { rows: [1, 2] },
  }) as FieldNode;
  applyFieldNodeFormErrors(root, [issue], [], 'write');
  expect(root.find('/rows/1')!.errors).toEqual([issue]);
  return root;
};

// filid:contract settle-form-reset-errors
it('keeps the error a form is given again although the row that held it is not loaded again', () => {
  const root = openRows();
  batchFieldNodeLoad(root, () => {
    reloadFieldNodeForm(root, { rows: [1] }, { deferValidation: true });
    applyFieldNodeFormErrors(root, [issue], [], 'write');
  });
  expect(root.find('/rows/1')).toBeNull();
  expect(root.globalErrors).toEqual([issue]);
});

it('does not count what a field held before the reset when it gets another error', () => {
  const root = openRows();
  reloadFieldNodeForm(root, { rows: [1, 2] }, {});
  root.setExternalErrors([issue]);
  const other = { dataPath: '/rows/1', message: 'Other' };
  root.find('/rows/1')!.setExternalErrors([other]);
  expect(root.globalErrors).toEqual([issue, other]);
});

it('does not count what a field got before the reset in the same batch', () => {
  const root = openRows();
  root.batch(() => {
    const row = root.find('/rows/1')!;
    row.setExternalErrors([{ dataPath: '/rows/1', message: 'Other' }]);
    row.setExternalErrors([issue]);
    row.clearExternalErrors();
    reloadFieldNodeForm(root, { rows: [1, 2] }, {});
    root.setExternalErrors([issue]);
  });
  expect(root.globalErrors).toEqual([issue]);
});

// `onValidate` hears by this event that the errors of the value before are gone, whether there were any or not.
it.each([[[issue]], [[]]])('tells of the list of the form when it had %j', (errors) => {
  const root = openRows();
  applyFieldNodeFormErrors(root, errors, [], 'write');
  let heard = 0;
  root.subscribe(({ type }) => {
    if (type & FieldNodeEventType.UpdateGlobalError) heard++;
  });
  reloadFieldNodeForm(root, { rows: [1] }, {});
  expect(root.globalErrors).toEqual([]);
  expect(heard).toBe(1);
});
