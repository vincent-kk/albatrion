import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import type { InstanceId } from '../../../../settle/types/address';
import type { FieldReading } from '../../../../settle/types/solvedState';
import { readPointer } from '../journal/observeJournal';
import type { ViewCall } from './fullWalkProbe';

/** The facts a slice 6 scene pins for one Solve. */
export interface SolveFacts {
  /** Live readings at the asked pointers: instance, parent, output and localOutput as JSON, terminal source. */
  readonly readings: Record<string, string>;
  /** Derived advances in list order: pointer, then `key` or `value` as JSON. */
  readonly derivedAdvance: string[];
  /** Lineage advances in list order: kind and pointer. */
  readonly lineageAdvances: string[];
  /** Frames the product walk took with an overwriting ancestor. */
  readonly overwrittenFrames: string[];
  /** Frames the product walk took for a field that is not live. */
  readonly notLiveFrames: string[];
  /** Injects, then resets: schema path at data path. */
  readonly injects: string[];
  readonly resets: string[];
  /** The asked pointers that the journal's computed set held when the view started. */
  readonly computedAtStart: string[];
}

/**
 * Read one Solve's facts at a set of pointers.
 * @param call - A view call after both walks ran
 * @param pointers - Pointers whose readings and journal membership are read
 * @param computedAtStart - The journal's computed set copied when the view started
 * @returns The facts, every model value written as JSON (undefined as the string `undefined`)
 */
export function readSolveFacts(
  call: ViewCall,
  pointers: readonly string[],
  computedAtStart: ReadonlySet<string>,
): SolveFacts {
  const product = call.product!;
  const fields = product.view.fields;
  const previous = call.input.canonicalBindings?.previous?.fields;
  const byPointer = new Map([...fields.values()].map((reading) => [readPointer(reading), reading]));
  const pointerOf = (instance: InstanceId) => {
    const reading = fields.get(instance) ?? previous?.get(instance);
    return reading ? readPointer(reading) : `#${instance}`;
  };
  const readings: Record<string, string> = {};
  for (const pointer of pointers) {
    const reading = byPointer.get(pointer);
    readings[pointer] = reading ? describeReading(reading) : 'absent';
  }
  return {
    readings,
    derivedAdvance: product.derivedAdvance.map((advance) =>
      `${pointerOf(advance.instance)} ${'value' in advance ? `value ${json(advance.value)}` : `key ${json(advance.key)}`}`,
    ),
    lineageAdvances: product.lineageAdvances.map((advance) => {
      if (advance.kind === 'charged') return `charged ${pointerOf(advance.demand.instance)}`;
      const source = advance.kind === 'created' ? advance.instance.source : advance.source;
      return `${advance.kind} ${joinPointer(source.path.map(String))}`;
    }),
    overwrittenFrames: call.frames.filter((frame) => frame.isOverwritten).map(({ pointer }) => pointer),
    notLiveFrames: call.frames.filter((frame) => !frame.isLive).map(({ pointer }) => pointer),
    injects: product.view.injects.map(({ rule, context }) => `${rule.schemaPath} at ${context.dataPath}`),
    resets: product.view.resetInteraction.map(({ rule, context }) => `${rule.schemaPath} at ${context.dataPath}`),
    computedAtStart: pointers.filter((pointer) => computedAtStart.has(pointer)),
  };
}

/** A reading in one line. */
function describeReading(reading: FieldReading): string {
  return `#${reading.instance} parent ${reading.parent ?? '-'} output ${json(reading.output)} localOutput ${json(reading.localOutput)}${reading.terminalSource ? ' terminal' : ''}`;
}

/** JSON of a model value, with `undefined` spelled out. */
function json(value: unknown): string {
  return value === undefined ? 'undefined' : JSON.stringify(value);
}
