import { step } from '../../../../step-reference/step';
import type { Flags, Operation, Result, Schema, State } from '../../../../step-reference/types';
import { createPropertyContext, FLAG_PROBES } from './createPropertyContext';
import type { FlagForm, FormOp } from './types';

/** What the reference interpreter gives for the load or one operation of a generated form. */
export interface ReferenceStep {
  /** Calls of a flag probe (`f`, `boom`) in the operation. */
  readonly calls: number;
  /** Flags of every reading that has them, by pointer; a reading without flags is absent. */
  readonly flags: ReadonlyMap<string, Flags>;
  /** Schema paths of the flag failures the operation reports, sorted. */
  readonly flagFailures: readonly string[];
  /** Whether the operation ended in a budget error. */
  readonly isBudget: boolean;
}

/** The reference operation of one generated operation. */
const toOperation = (op: FormOp, log: string[]): Operation => {
  switch (op.kind) {
    case 'write':
      return { path: op.path, value: op.value } as Operation;
    case 'context':
      return { kind: 'context', value: createPropertyContext(log, op.v) };
    case 'insert':
      return { kind: 'insert', path: op.path, index: op.index, value: op.value } as Operation;
    case 'push':
      return { kind: 'push', path: op.path, value: op.value } as Operation;
    case 'remove':
      return { kind: 'remove', path: op.path, index: op.index } as Operation;
  }
};

/**
 * Play a generated form through the reference interpreter, which imports no engine code.
 * @param form - Generated form
 * @returns One step for the load and one per operation
 */
export function playReference(form: FlagForm): ReferenceStep[] {
  const log: string[] = [];
  let state: State | undefined;
  const operations: Operation[] = [
    { kind: 'load', value: form.value, context: createPropertyContext(log, 1) } as Operation,
    ...form.ops.map((op) => toOperation(op, log)),
  ];
  return operations.map((operation) => {
    log.length = 0;
    const result: Result = step(form.schema as Schema, state, operation);
    state = result.state;
    const flags = new Map<string, Flags>();
    for (const [path, reading] of result.readings)
      if (reading.flags) flags.set(path, reading.flags);
    return {
      calls: log.filter((call) => FLAG_PROBES.includes(call.split(' ')[0])).length,
      flags,
      flagFailures: (result.failures ?? [])
        .filter(({ kind }) => kind === 'flag')
        .map(({ schemaPath }) => schemaPath)
        .sort(),
      isBudget: result.error !== undefined,
    };
  });
}
