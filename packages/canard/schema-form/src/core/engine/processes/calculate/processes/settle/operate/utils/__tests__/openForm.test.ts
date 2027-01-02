import { afterEach, expect, it, vi } from 'vitest';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type * as wave from '../../../wave';
import type * as budget from '../../../collect/utils/collectBudgetReport';
import { BudgetError } from '../../../utils/errors/BudgetError';
import { operate } from '../operate';
import { compileForm, createEngineState } from './fixtures/createEngineState';

/** What opening the layout throws, and whether the report of a limit throws as well. */
const failure = vi.hoisted(() => ({
  opening: undefined as Error | undefined,
  reporting: undefined as Error | undefined,
}));
vi.mock('../../../wave', async (load) => {
  const actual = await load<typeof wave>();
  return {
    ...actual,
    openLayout: (...args: Parameters<typeof actual.openLayout>) => {
      actual.openLayout(...args);
      if (failure.opening) throw failure.opening;
    },
  };
});
vi.mock('../../../collect/utils/collectBudgetReport', async (load) => {
  const actual = await load<typeof budget>();
  return {
    collectBudgetReport: (
      ...args: Parameters<typeof actual.collectBudgetReport>
    ) => {
      if (failure.reporting) throw failure.reporting;
      return actual.collectBudgetReport(...args);
    },
  };
});

const COMPILED = compileForm({
  type: 'object',
  properties: { a: { type: 'number' } },
});
/** Give a form that holds nothing a write as its first operation. */
function openWithWrite() {
  const engineState = createEngineState(COMPILED);
  const open = () =>
    operate(
      engineState,
      { context: undefined, initialData: undefined },
      { kind: 'write', target: { segments: ['a'] }, value: 1, mode: 'replace', origin: 'call' },
    );
  return { engineState, open };
}
afterEach(() => {
  failure.opening = failure.reporting = undefined;
});

it('tells a limit and holds no form', () => {
  failure.opening = new BudgetError();
  const { engineState, open } = openWithWrite();
  expect(open()).toMatchObject({ reports: [{ kind: 'budget' }] });
  expect(engineState.state).toBeUndefined();
});

it.each([
  [
    'the report of a limit',
    { opening: new BudgetError(), reporting: new Error('stopped') },
  ],
  ['anything but a limit', { opening: new Error('stopped') }],
])('holds no form and throws the error of %s', (_, errors) => {
  Object.assign(failure, errors);
  const { engineState, open } = openWithWrite();
  expect(open).toThrow('stopped');
  expect(engineState.state).toBeUndefined();
});

it.each<[string, OperationInput]>([
  [
    'writes to an address without a field',
    { kind: 'write', target: { segments: ['none'] }, value: 1, mode: 'replace', origin: 'call' },
  ],
  [
    'writes what the form holds already',
    { kind: 'write', target: { segments: [] }, value: undefined, mode: 'replace', origin: 'call' },
  ],
  ['brings the context the form has', { kind: 'context', value: undefined }],
])('holds no form after a first input that %s, so the next one is the first', (_, idle) => {
  const engineState = createEngineState(COMPILED);
  const services = { context: undefined, initialData: undefined };
  operate(engineState, services, idle);
  expect(engineState.state).toBeUndefined();
  operate(engineState, services, {
    kind: 'write',
    target: { segments: ['a'] },
    value: 1,
    mode: 'replace',
    origin: 'call',
  });
  expect(engineState.state!.operation).toBe(1);
  expect(engineState.state!.published[0]).toEqual({ a: 1 });
});
