import Ajv from 'ajv';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import {
  SetValueOption,
  buildFieldNodeTree,
  mountFieldNode,
} from '@/schema-form/core/surface';

import {
  type Address,
  addressOf,
  isSameValue,
} from '../wave-reference/algebra';
import {
  type FormInput,
  type Outcome,
  createWaveForm,
} from '../wave-reference/waveForm';
import type { WaveCase } from './generateWaveForm';
import { PRODUCT_CONVERSIONS } from './productConversions';

/** The first disagreement of one case. */
export interface WaveDifference {
  /** Number of inputs settled before it; 0 is the load. */
  readonly input: number;
  readonly subject: string;
  readonly engine: unknown;
  readonly reference: unknown;
}
/** What comparing one case found. */
export type WaveVerdict =
  | { readonly type: 'same'; readonly waves: number; readonly failures: number }
  | { readonly type: 'refused'; readonly name: string }
  | { readonly type: 'outside'; readonly reason: string }
  | {
      /** A difference whose cause awaits a decision. */
      readonly type: 'undecided';
      readonly cause: 'empty container';
      readonly difference: WaveDifference;
    }
  | { readonly type: 'different'; readonly difference: WaveDifference };

/** The limits both sides use. */
export interface WaveLimits {
  readonly waves: number;
}

const ajv = new Ajv({ strict: false });
/** What the reference asks its host for: the product's conversions and a schema validator. */
const HOST = {
  conversions: PRODUCT_CONVERSIONS,
  validator: (schema: unknown) => {
    const validate = ajv.compile(schema as object);
    return (value: unknown) => validate(value ?? {}) === true;
  },
};
/** Waves after which a value that doubles in every wave has left the finite numbers. */
const OVERFLOW_WAVES = 1100;
/** Spell a node path. */
const toPointer = (path: Address): string =>
  path.map((step) => '/' + step).join('');

/** Wrap every handler of a schema so that its requests are recorded. The reference spells an address its own way. */
function recordHandlers(
  schema: any,
  requests: string[],
  toPath: (dataPath: string) => string = (dataPath) => dataPath,
): any {
  if (Array.isArray(schema))
    return schema.map((item) => recordHandlers(item, requests, toPath));
  if (typeof schema === 'function')
    return (value: unknown, context: { dataPath: string }) => {
      const result = schema(value, context);
      requests.push(
        toPath(context.dataPath) +
          ' ' +
          JSON.stringify(value) +
          ' ' +
          spell(result),
      );
      return result;
    };
  if (typeof schema !== 'object' || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [
      key,
      recordHandlers(value, requests, toPath),
    ]),
  );
}
/** Spell a value with its undefined members. */
const spell = (value: unknown): string =>
  JSON.stringify(value, (_, item) =>
    item === undefined ? '<undefined>' : item,
  ) ?? '<undefined>';

/** An object or array without members. */
const isEmptyContainer = (value: unknown): boolean =>
  typeof value === 'object' &&
  value !== null &&
  Object.keys(value).length === 0;

/** Every error an operation threw, whether alone or bundled. */
const listErrors = (error: any): readonly any[] =>
  error?.details?.errors ?? [error];
/** Whether an error says that the input reached a limit, so that nothing of it was kept. */
const isFailedInput = (error: unknown): boolean =>
  listErrors(error).some(({ specific }) => specific === 'BUDGET_EXCEEDED');
/** Whether an error only reports a finding about a form that settled: a handler named an address no field has. */
const isReport = (error: unknown): boolean =>
  listErrors(error).every(
    ({ specific }) => specific === 'INJECT_TARGET_MISSING',
  );

/** Whether the reference carries a value past the finite numbers, which the product does not read as a number. */
function overflows(waveCase: WaveCase, inputs: number): boolean {
  const form = createWaveForm(
    waveCase.schema,
    waveCase.initial,
    HOST,
    OVERFLOW_WAVES,
  );
  const outcomes = [
    form.loaded,
    ...waveCase.inputs.slice(0, inputs).map((input) => form.submit(input)),
  ];
  return outcomes.some(
    (outcome) =>
      'waves' in outcome &&
      outcome.waves.some(({ derived, injected }) =>
        [...derived, ...injected].some(
          ({ value }) => typeof value === 'number' && !Number.isFinite(value),
        ),
      ),
  );
}

/** Apply one input through the public nodes. A missing target means the input does not apply. */
function applyInput(root: any, input: FormInput): (() => void) | undefined {
  if (input.type === 'reset') return undefined;
  if ('value' in input && !('path' in input))
    return () =>
      root.setValue(
        structuredClone(input.value),
        input.type === 'merge'
          ? SetValueOption.Merge
          : SetValueOption.Overwrite,
      );
  const node = root.find(toPointer(input.path));
  if (node === null) return undefined;
  if (!('edit' in input)) return () => node.setValue(input.value);
  if (node.type !== 'array') return undefined;
  const { edit } = input;
  switch (edit.type) {
    case 'replace':
      return () => node.setValue([...edit.items]);
    case 'push':
      return () =>
        edit.value === undefined ? node.push() : node.push(edit.value);
    case 'insert':
      return () => node.insert(edit.index, edit.value);
    case 'remove':
      return () => node.remove(edit.index);
    default:
      return () => node[edit.type]();
  }
}

/**
 * Run one case on the engine and on the reference and compare every reading after every input.
 * @param waveCase - Generated form and inputs.
 * @param limits - Limits given to the reference; the engine has the same ones.
 * @returns The verdict; a refused or outside case is named, never counted as equal.
 */
export function compareWaveForm(
  waveCase: WaveCase,
  limits: WaveLimits,
): WaveVerdict {
  const engineRequests: string[] = [];
  const referenceRequests: string[] = [];
  const reference = (() => {
    try {
      return createWaveForm(
        recordHandlers(waveCase.schema, referenceRequests, (key) =>
          toPointer(addressOf(key)),
        ),
        waveCase.initial,
        HOST,
        limits.waves,
      );
    } catch (error) {
      return String(error);
    }
  })();
  if (typeof reference === 'string')
    return { type: 'outside', reason: reference };
  let root: any;
  let loadError: unknown;
  try {
    root = buildFieldNodeTree({
      jsonSchema: recordHandlers(waveCase.schema, engineRequests),
      defaultValue: structuredClone(waveCase.initial) as any,
      validator: createTestValidator(),
    });
    mountFieldNode(root);
  } catch (error) {
    const refusal = (error as { details?: { refusal?: string } }).details
      ?.refusal;
    if (refusal !== undefined) return { type: 'refused', name: refusal };
    if (root === undefined || isFailedInput(error)) loadError = error;
  }
  let failures = 0;
  let emptyContainer: WaveDifference | undefined;
  let waves = 0;
  const compare = (
    input: number,
    outcome: Outcome,
    error: unknown,
  ): WaveDifference | undefined => {
    const hasFailed = 'failure' in outcome;
    const differ = (
      subject: string,
      engine: unknown,
      expected: unknown,
    ): WaveDifference => ({
      input,
      subject,
      engine,
      reference: expected,
    });
    if (hasFailed !== (error !== undefined))
      return differ(
        'failure',
        error === undefined ? 'settled' : String(error),
        hasFailed ? outcome.failure : 'settled',
      );
    if (hasFailed) failures++;
    else waves += outcome.waves.length;
    if (hasFailed && input === 0) return undefined;
    const nodes = new Map<string, any>();
    const visit = (node: any, path: string): void => {
      nodes.set(path, node);
      for (const child of node.children ?? []) visit(child, child.path);
    };
    visit(root, '');
    const last =
      'waves' in outcome ? outcome.waves[outcome.waves.length - 1] : undefined;
    const layout = last?.state.layout;
    if (layout !== undefined) {
      const expected = new Map(
        [...layout.values()].map(({ path }) => [toPointer(path), path]),
      );
      for (const path of nodes.keys())
        if (!expected.has(path === '/' ? '' : path))
          return differ(path + ' is active', true, false);
      for (const [pointer, path] of expected) {
        const node = nodes.get(pointer);
        if (node === undefined)
          return differ(pointer + ' is active', false, true);
        const { own } = reference.read(path);
        if (isEmptyContainer(node.value) && own === undefined) {
          emptyContainer ??= differ(pointer + ' own value', node.value, own);
          continue;
        }
        if (!isSameValue(node.value, own))
          return differ(pointer + ' own value', node.value, own);
      }
    }
    const output = reference.output();
    if (!isSameValue(root.outputValue, output))
      return differ('output', root.outputValue, output);
    const engineCalls = engineRequests.splice(0);
    const referenceCalls = referenceRequests.splice(0);
    return !hasFailed && engineCalls.join('\n') !== referenceCalls.join('\n')
      ? differ('inject calls', engineCalls, referenceCalls)
      : undefined;
  };
  const conclude = (difference: WaveDifference | undefined): WaveVerdict => {
    if (difference !== undefined) return { type: 'different', difference };
    return emptyContainer === undefined
      ? { type: 'same', waves, failures }
      : {
          type: 'undecided',
          cause: 'empty container',
          difference: emptyContainer,
        };
  };
  let difference = compare(0, reference.loaded, loadError);
  if (difference !== undefined || 'failure' in reference.loaded)
    return conclude(difference);
  for (const [index, input] of waveCase.inputs.entries()) {
    const apply = applyInput(root, input);
    if (apply === undefined) continue;
    let error: unknown;
    try {
      apply();
    } catch (thrown) {
      if (isFailedInput(thrown)) error = thrown;
      else if (!isReport(thrown)) throw thrown;
    }
    const outcome = reference.submit(input);
    difference = compare(index + 1, outcome, error);
    if (difference?.subject === 'failure' && overflows(waveCase, index + 1))
      return { type: 'outside', reason: 'a value past the finite numbers' };
    if (difference !== undefined) break;
  }
  return conclude(difference);
}
