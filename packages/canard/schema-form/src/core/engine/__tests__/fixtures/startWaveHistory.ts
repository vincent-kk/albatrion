import Ajv from 'ajv';

import { isPlainObject } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { Operation } from '../step-reference/types';
import type { Address, Fields, Raw } from '../wave-reference/algebra';
import {
  type FieldReading,
  type FormInput,
  type Outcome,
  createWaveForm,
} from '../wave-reference/waveForm';
import { OutsideWaveReferenceError } from './OutsideWaveReferenceError';
import { PRODUCT_CONVERSIONS } from './productConversions';

const ajv = new Ajv({ strict: false, validateSchema: false });
/** Waves the engine allows one input. */
const WAVES = 1024;

/** A form of the wave reference driven by the operations the step reference takes. */
export interface WaveHistory {
  /** Settle one operation; a batch settles its writes one by one. */
  readonly submit: (operation: Operation) => void;
  readonly output: () => Raw;
  readonly read: (path: Address) => FieldReading;
  /** Addresses of the live fields, the root first. */
  readonly live: () => readonly Address[];
}

/**
 * Load a form in the wave reference and offer the operation syntax of the step reference.
 * @param schema - Authored schema, handlers included.
 * @param load - The load operation the history starts with.
 * @returns The history.
 * @throws OutsideWaveReferenceError when the reference has no such operation; Error when an input fails.
 */
export function startWaveHistory(
  schema: unknown,
  load: Operation,
): WaveHistory {
  const mount = (operation: Operation) => {
    if (!('kind' in operation) || operation.kind !== 'load')
      throw new Error('The wave reference starts with a load');
    return createWaveForm(
      schema as Raw,
      fillHoles(operation.value) as Raw,
      {
        conversions: PRODUCT_CONVERSIONS,
        context: operation.context as Raw,
        validator: (condition) => {
          const validate = ajv.compile(condition as object);
          return (value) => validate(value ?? {}) === true;
        },
      },
      WAVES,
    );
  };
  let form = mount(load);
  let last = keepWaves(form.loaded);
  const live = () =>
    [...last[last.length - 1]!.state.layout.values()].map(({ path }) => path);
  /** Find the live field a pointer names, which tells an array index from a numeric name. */
  const toAddress = (pointer: string): Address => {
    const found = live().find(
      (path) => joinPointer(path.map(String)) === pointer,
    );
    if (!found) throw new OutsideWaveReferenceError('write at ' + pointer);
    return found;
  };
  const submit = (operation: Operation): void => {
    if ('kind' in operation && operation.kind === 'load') {
      form = mount(operation);
      last = keepWaves(form.loaded);
    } else if ('kind' in operation && operation.kind === 'batch')
      operation.writes.forEach(submit);
    else
      last = keepWaves(
        form.submit(
          toFormInput(operation, toAddress, (path) => form.read(path).own),
        ),
      );
  };
  return {
    submit,
    output: () => form.output(),
    read: (path) => form.read(path),
    live,
  };
}
/** Copy data so that a hole of an array is a position without a value; the reference has no holes. */
function fillHoles(value: unknown): unknown {
  if (Array.isArray(value)) return Array.from(value, fillHoles);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([name, child]) => [name, fillHoles(child)]),
  );
}
/** Read the waves of an input that settled. */
function keepWaves(outcome: Outcome) {
  if ('failure' in outcome)
    throw new Error('The wave reference fails: ' + outcome.failure);
  return outcome.waves;
}

/** Spell an operation as an input of the wave reference. */
function toFormInput(
  operation: Exclude<Operation, { kind: 'load' | 'batch' }>,
  toAddress: (pointer: string) => Address,
  readOwn: (path: Address) => Raw,
): FormInput {
  if (!('path' in operation))
    throw new OutsideWaveReferenceError(operation.kind);
  const path = toAddress(operation.path);
  if (!('kind' in operation))
    return toWrite(path, operation.value as Raw, operation.merge === true);
  switch (operation.kind) {
    case 'update':
      return toWrite(path, operation.update(readOwn(path)) as Raw, false);
    case 'updateItem':
      return toWrite([...path, operation.index], operation.value as Raw, false);
    case 'push':
      return {
        type: 'array',
        path,
        edit: { type: 'push', value: operation.value as Raw },
      };
    case 'insert':
      return {
        type: 'array',
        path,
        edit: {
          type: 'insert',
          index: operation.index,
          value: operation.value as Raw,
        },
      };
    case 'remove':
      return {
        type: 'array',
        path,
        edit: { type: 'remove', index: operation.index },
      };
    case 'pop':
    case 'clear':
      return { type: 'array', path, edit: { type: operation.kind } };
    default:
      if (operation.kind === 'reset' && path.length === 0)
        return { type: 'reset' };
      throw new OutsideWaveReferenceError(operation.kind);
  }
}
/** Spell a write; a merge below the root is a merge of the enclosing objects. */
function toWrite(path: Address, value: Raw, isMerge: boolean): FormInput {
  if (isMerge && isPlainObject(value)) {
    if (path.some((step) => typeof step === 'number'))
      throw new OutsideWaveReferenceError('merge below a row');
    return {
      type: 'merge',
      value: path.reduceRight<Raw>(
        (child, name) => ({ [name]: child }),
        value as Raw,
      ) as Fields,
    };
  }
  return { type: 'set', path, value };
}
