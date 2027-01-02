import { expect, it } from 'vitest';

import type { State } from '../../../../structures/state/types/state';
import { readOwnKeys } from '../install/readOwnKeys';

/** An object that declares `a`. */
const createForm = () =>
  ({
    ownRecords: new WeakSet(),
    contentLocal: [0],
    contentTemplate: [{ childByKey: [new Map([['a', [1]]])] }],
  }) as unknown as State;

it('leaves the portions of the fields out of a record that is not divided yet', () => {
  const form = createForm();
  const record = { a: 1, m: 5 };
  expect(readOwnKeys(form, 0, record)).toEqual({ m: 5 });
  form.ownRecords.add(record);
  expect(readOwnKeys(form, 0, record)).toEqual({ a: 1, m: 5 });
});

it('looks only at the names it is given', () => {
  const record = { m: 5, n: 6 };
  expect(readOwnKeys(createForm(), 0, record, ['n', 'left'])).toEqual({ n: 6 });
});
