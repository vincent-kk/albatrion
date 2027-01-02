import { expect, it } from 'vitest';

import { operate } from '../../processes/settle/operate/utils/operate';
import { compile, openCapturedForm } from '../fixtures/openCapturedForm';
import { listLatePublications } from './fixtures/rebuiltForm/listLatePublications';

it('names a value published at a row that has ended, and none it had before', () => {
  const items = { type: 'object', properties: { a: { type: 'number' } } };
  const properties = { rows: { type: 'array', items } };
  const form = openCapturedForm(compile({ type: 'object', properties }), {
    rows: [{ a: 1 }, { a: 2 }],
  });
  const { state } = form;
  const ended = state.published.findIndex(
    (value) => (value as { a?: number } | undefined)?.a === 2,
  );
  operate(
    form,
    { context: undefined, initialData: undefined },
    {
      kind: 'array',
      target: { segments: ['rows'] },
      verb: { kind: 'remove', index: 1 },
    },
  );
  const former = state.published.slice();
  expect(listLatePublications(former, form)).toEqual([]);
  state.published[ended] = { a: 3 };
  expect(listLatePublications(former, form)).toEqual([
    'a value published outside the form at ' + ended,
  ]);
});
