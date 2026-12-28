import { expect, it } from 'vitest';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import { compileForm } from '../../operate/utils/__tests__/fixtures/createEngineState';
import {
  mount,
  NUMBER,
  run,
} from '../../operate/utils/__tests__/fixtures/drawnInputs';

/** A row whose field shows while `/on` has a value. */
const rowShownAt = (value: number) => ({
  type: 'object',
  properties: { x: { ...NUMBER, controls: { active: `/on === ${value}` } } },
});
const set = (value: number): OperationInput => ({
  kind: 'write',
  origin: 'call',
  mode: 'replace',
  target: { segments: ['on'] },
  value,
});

it('follows the rows that take the places of others with the same kept values', () => {
  const form = mount(
    compileForm({
      type: 'object',
      properties: {
        on: NUMBER,
        rows: {
          type: 'array',
          prefixItems: [rowShownAt(1), rowShownAt(2)],
          items: NUMBER,
        },
      },
    } as Parameters<typeof compileForm>[0]),
    { on: 0, rows: [{ x: 9 }, { x: 9 }] },
  );
  const listKept = () =>
    form.inactive!.owners.get(0)?.entries.map(({ path, value }) => [path, value]);
  const kept = [
    ['/rows/0/x', 9],
    ['/rows/1/x', 9],
  ];
  expect(listKept()).toEqual(kept);
  // Each place declares its own row, so other occurrences stand there now with the same kept values.
  run(form, {
    kind: 'array',
    target: { segments: ['rows'] },
    verb: { kind: 'insert', index: 0, value: { x: 9 } },
  });
  expect(listKept()).toEqual(kept);
  expect(run(form, set(1))).toMatchObject({ kind: 'settled' });
  expect(listKept()).toEqual([['/rows/1/x', 9]]);
  run(form, set(0));
  expect(listKept()).toEqual(kept);
});
