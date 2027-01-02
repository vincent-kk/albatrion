import { expect } from 'vitest';

import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { isArrayNode, mountFieldNode } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';
import { FormErrorCode } from '@/schema-form/errors';

import { createTestValidator } from '../../../../../../__tests__/fixtures/createTestValidator';
import { buildFieldNodeTree } from '../../../../../../surface/utils/binding/buildFieldNodeTree';
import { applyAction } from '../../../../../__tests__/differential-probe/engine/applyAction';
import { restateTypeConflicts } from '../../../../../__tests__/fixtures/restateTypeConflicts';
import { restateVacantItems } from '../../../../../__tests__/fixtures/restateVacantItems';
import { startWaveHistory } from '../../../../../__tests__/fixtures/startWaveHistory';
import type { step } from '../../../../../__tests__/step-reference/step';
import type {
  Operation,
  Result,
  Schema,
  State,
} from '../../../../../__tests__/step-reference/types';
import { compileInjectHandlers } from './compileInjectHandlers';

/** One operation of a case and what the reference gives after it. */
interface HistoryStep {
  readonly operation: Operation;
  readonly result: Result;
}
/** The nodes of a form by the lifetime of their field. */
type HeldNodes = Map<number, FieldNode>;

/**
 * Dispatch the history of a step-reference case through the native root too, and compare its output with that
 * reference, or with the decided result where a decision changed it.
 * @param reference - The step reference the case itself asserts on, loaded before Vitest wraps it.
 * @returns A step of that reference which also checks the engine.
 */
export function compareStep(reference: typeof step): typeof step {
  const histories = new WeakMap<State, readonly HistoryStep[]>();
  return (schema, before, operation, switches, seed, trace) => {
    const result = reference(schema, before, operation, switches, seed, trace);
    const previous = before ? histories.get(before) : [];
    const first = previous?.[0]?.operation ?? operation;
    if (!previous || !('kind' in first) || first.kind !== 'load')
      throw new Error(
        'Settlement observation unavailable: reference state without its load history',
      );
    const next = [...previous, { operation, result }];
    const operations = next.map((entry) => entry.operation);
    const root = buildFieldNodeTree({
      jsonSchema: compileInjectHandlers(schema),
      defaultValue: first.value,
      context: first.context,
      validator:
        switches?.conditionProvider || needsValidator(schema)
          ? createTestValidator()
          : undefined,
      errorReporter: { hasConsumer: () => true, report: () => undefined },
    });
    const held: HeldNodes = new Map();
    histories.set(result.state, next);
    for (const [index, entry] of next.entries()) {
      const run = () =>
        index > 0
          ? advance(root, entry.operation, held)
          : mountFieldNode(root, undefined, { deferValidation: true });
      if (isDiscarded(operations.slice(0, index + 1))) {
        expect(run).toThrow(
          expect.objectContaining({ code: FormErrorCode.BudgetExceeded }),
        );
        if (index === 0) {
          expect(root.outputValue).toBeUndefined();
          return result;
        }
      } else runSettled(run, entry.result, next[index - 1]?.result);
      holdNodes(root, entry.result, held);
    }
    let kept = next.length - 1;
    while (isDiscarded(operations.slice(0, kept + 1))) kept--;
    expect(root.outputValue).toStrictEqual(
      readExpectedOutput(
        schema,
        operations.slice(0, kept + 1),
        next[kept]!.result,
      ),
    );
    return result;
  };
}

/**
 * The cases whose subject a decision changed: a field that changes its type keeps its source, and a key that only an
 * unapplied fragment declares is an undeclared key. The wave reference judges them.
 */
const JUDGED_BY_WAVES = [
  'starts each selected item type with its own source',
  "discards the source at '/v/0' when its owner type changes",
  "discards the source at '/v/x' when its owner type changes",
  'admits a nested array at the address of a replaced object',
  'keeps a numeric object key distinct from an enclosing array position during selection',
  'recreates both ownership trees when their container type changes',
];
/**
 * A self-typing field or unbounded recursive object can prevent settlement. The input is discarded whole, so a form does not
 * open with it and a write leaves the form as it was. The value tells which histories end with one.
 */
const DISCARDED: Readonly<
  Record<string, (history: readonly Operation[]) => boolean>
> = {
  // DECISIONS.md: a recursive object without an exit exhausts the structure limit on load.
  'charges repeated recursive shape demand to the active declaration': () => true,
  'bounds recursive shape growth through one inherited default declaration': () => true,
  'a typing selector reads the current formula result': (history) =>
    history.length === 2 || readLoaded(history, 'a') === 2,
  'narrows its own target while another target stays inactive with p declared first':
    () => true,
  'narrows its own target while another target stays inactive with flag declared first':
    () => true,
  'can change the output when a fresh load loses the stored union source': () =>
    true,
  'keeps the typed read of the target through its ancestor object': () => true,
  'types from absence while its target is inactive': () => true,
  'types its directly read source while using typed readings at other paths':
    () => true,
  'types its own empty string with omitEmpty false': () => true,
  'bounds an item type selector that reads its own source': (history) =>
    history.length === 4,
};
/** The case whose condition throws for the stored text of the field it types. It reads the number the field shows. */
const THROWS_NOTHING =
  'keeps the raw-target and ordinary failures of a self-typing gate';
/** The case that writes an object whose formula reads the value it had, so the formula does not run again. */
const RUNS_NO_FORMULA =
  'consumes whole-write staleness when a derived expression throws';
/** Changed outputs of loads and writes the wave reference does not judge, by case and history length. */
const DECIDED_OUTPUTS: Readonly<
  Record<string, Readonly<Record<number, unknown>>>
> = {
  // CONTROLS-077: the fragment default belongs to the object. The child keeps its own default.
  'chooses between node and fragment defaults by declaration order': {
    1: { value: 'node' },
  },
  'chooses between fields and fragment defaults by declaration order': {
    1: { value: 'fields' },
  },
  // DECISIONS.md: a condition that a fragment states counts while the fragment applies.
  'gates a fields control by its owning declaration (false)': {
    1: { enabled: false, box: { label: 'x' } },
  },
  // DECISIONS.md: only the winning watch list is observed. An inactive fragment supplies no list.
  'ignores an array watch from an inactive fragment': {
    3: { source: 'source', watched: 2, value: 'manual' },
  },
  // A shown object without a value has none to show, whatever its omitEmpty says, and a vacant position is undefined.
  'composes empty containers without erasing the source presence of a supplied object':
    {
      1: {
        nil: null,
        leaves: [undefined],
        objects: [undefined],
        arrays: [undefined],
      },
    },
  // A vacant position is undefined and not null, so the field that waits for null to end shows.
  'an absent item reads null at its own path and reloads equally': {
    2: { arr: [undefined], notNull: true },
  },
  // A name only an unapplied fragment declares is an undeclared key, and it goes when the fragment applies.
  'flags a conflict when the intersection of all selected type contributions is empty although every pair overlaps, as the reference does':
    { 1: { on: false, v: 0 }, 2: { on: true } },
  // NaN is no value and selects no branch, so both branch names are undeclared keys.
  'selects a discriminator from the accepted finite number': {
    1: { nan: 'shown', finite: 'hidden' },
  },
  // A number shows its text once its type is string.
  'bounds an item type selector that reads its own source': { 2: ['9'] },
  // The items keep the reset source when their type changes back.
  'forgets inactive item sources inside a reset subtree': {
    3: { numeric: true, list: [7, 8] },
  },
  // A formula that applies again to a field with a value only records what it reads.
  'detaches a formula when a later declaration supplies an undefined derived control':
    { 4: { off: false, from: 'after', value: 'before' } },
  // The condition reads the number, so nothing throws and the fragment stays applied.
  [THROWS_NOTHING]: { 2: { p: 2, flag: 'visible' } },
  // The inner condition throws, so its fragment does not apply and its name is an undeclared key.
  'points a nested conjunction failure to the clause that threw': {
    1: { enabled: true, branch: 'held' },
  },
};
/** Read the output a case expects: the decided one, or what the step reference gives. */
function readExpectedOutput(
  schema: Schema,
  history: readonly Operation[],
  result: ReturnType<typeof step>,
): unknown {
  const name = expect.getState().currentTestName ?? '';
  const decided = DECIDED_OUTPUTS[name]?.[history.length];
  if (decided && hasLoadedValue(history) && !isFiniteSelection(history[0]!))
    return decided;
  if (!JUDGED_BY_WAVES.includes(name))
    return restateVacantItems(restateTypeConflicts(result.readings)).get('')
      ?.output;
  const waves = startWaveHistory(schema, history[0]!);
  // A write to a node that has left changes nothing, and the wave reference holds no nodes.
  for (const operation of history.slice(1))
    if (!('kind' in operation) || operation.kind !== 'setHeld')
      waves.submit(operation);
  return waves.output();
}

/** Tell whether the last operation of a history does not settle. */
const isDiscarded = (history: readonly Operation[]): boolean =>
  DISCARDED[expect.getState().currentTestName ?? '']?.(history) === true;
/** Tell whether a schema has an `if`, whose decision needs a validator, and the case is not about lacking one. */
const needsValidator = (schema: Schema): boolean =>
  JSON.stringify(schema).includes('"if":') &&
  expect.getState().currentTestName !==
    'keeps both branches inactive when the provider cannot compile the predicate';
/** List the addresses the reference marks with a conflict of types. */
const listConflicts = (result: Result | undefined): string[] =>
  [...(result?.readings ?? [])].flatMap(([path, { hasTypeConflict }]) =>
    hasTypeConflict ? [path] : [],
  );
/**
 * Run an operation that settles. One whose condition or formula throws reports it where it is written and stays applied. So does one
 * that brings a conflict of types; a conflict that was there before is not reported again.
 */
function runSettled(
  run: () => void,
  result: Result,
  previous: Result | undefined,
): void {
  const failure = result.failures?.find(
    ({ kind }) => kind === 'gate' || kind === 'derived',
  );
  const name = expect.getState().currentTestName;
  if (failure && name !== THROWS_NOTHING && name !== RUNS_NO_FORMULA) {
    expect(run).toThrow(
      expect.objectContaining({
        code: FormErrorCode.ExpressionThrew,
        message: expect.stringContaining(failure.schemaPath),
      }),
    );
    return;
  }
  const former = listConflicts(previous);
  if (listConflicts(result).every((path) => former.includes(path)))
    return run();
  expect(run).toThrow(
    expect.objectContaining({ code: FormErrorCode.SharedNodeConflict }),
  );
}

/** Keep the node of every live field by the lifetime the reference gives it, also after the field leaves. */
function holdNodes(
  root: FieldNode,
  { readings }: Result,
  held: HeldNodes,
): void {
  for (const [path, { isLive, instance }] of readings) {
    const node = isLive && !held.has(instance) && root.find(path);
    if (node) held.set(instance, node);
  }
}
/** Apply a reference operation through the public binding. */
function advance(root: FieldNode, input: Operation, held: HeldNodes): void {
  if ('kind' in input && input.kind === 'setHeld') {
    const node = held.get(input.instance);
    if (!node) throw new Error('No node was held for ' + input.instance);
    node.setValue(input.value);
  } else if ('kind' in input && input.kind === 'batch') {
    root.batch(() => {
      for (const write of input.writes) applyAction(root, write);
    });
  } else if (!writeTail(root, input)) applyAction(root, input);
}
/**
 * Write a position no declaration covers, in the one case about such positions. It has no field, so the whole list is
 * written. In every other case a missing field is a failure.
 * @returns Whether the operation was such a write.
 */
function writeTail(root: FieldNode, input: Operation): boolean {
  if (
    expect.getState().currentTestName !==
      'keeps raw extras beyond a tuple prefix without instantiating them' ||
    'kind' in input
  )
    return false;
  const at = input.path.lastIndexOf('/');
  expect(root.find(input.path)).toBeNull();
  const list = root.find(input.path.slice(0, at));
  if (!list || !isArrayNode(list) || !isArray(list.source)) return false;
  const written = [...list.source];
  written[Number(input.path.slice(at + 1))] = input.value;
  list.setValue(written);
  return true;
}
/** Read a name of the value a history starts with. */
const readLoaded = (history: readonly Operation[], name: string): unknown => {
  const [load] = history;
  return load && 'value' in load && isPlainObject(load.value)
    ? load.value[name]
    : undefined;
};
/** Tell whether a history starts with a value at all. */
const hasLoadedValue = ([load]: readonly Operation[]): boolean =>
  load !== undefined && 'value' in load && load.value !== undefined;
/** Tell whether a load brings a discriminator the step reference reads as the product does. */
const isFiniteSelection = (load: Operation): boolean =>
  'value' in load &&
  isPlainObject(load.value) &&
  Number.isFinite(load.value.kind);
