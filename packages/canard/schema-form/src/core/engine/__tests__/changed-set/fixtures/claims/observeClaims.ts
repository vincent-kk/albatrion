import { CheckpointRows } from '../../../../settle/solve/utils/projection/candidate/rows/CheckpointRows';
import type { FieldReading } from '../../../../settle/types/solvedState';
import type { CorpusScene } from '../corpus/types';
import type { ViewCall } from '../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../fullWalk/observeFullWalk';
import { readSolveFacts, type SolveFacts } from '../fullWalk/readSolveFacts';
import { readPointer } from '../journal/observeJournal';
import { isSameContent } from '../readings/isSameContent';
import {
  armClaimsProbe,
  type ComparisonRecord,
  disarmClaimsProbe,
  type EvaluationRecord,
  type ReplayRecord,
} from './claimsProbe';

/** Directory closes that publish no readings since the last view: a Solve's layouts are one more. */
let unpublishedCloses = 0;
const finishCoordinates = CheckpointRows.prototype.finishCoordinates;
CheckpointRows.prototype.finishCoordinates = function (publishesReadings = true) {
  if (!publishesReadings) unpublishedCloses++;
  return finishCoordinates.call(this, publishesReadings);
};

/** What a claims scene records for one Solve. */
export interface ClaimSolve extends SolveFacts {
  /** Layouts of the Solve. */
  readonly layouts: number;
  /** The asked pointers that `journal.registerTargets` held when the view started. */
  readonly registerTargetsAtStart: string[];
  /** Derived evaluations at the asked pointers' slots: pointer, `changed`, the register's `isFormula`. */
  readonly evaluations: string[];
  /** Held loop replays: the component's slots and whether the held sweep was installed. */
  readonly replays: string[];
  /** One line per fact of `readClaimDetail` at the asked pointers. */
  readonly detail: string[];
}

/** A claims scene's Solves by `<step> solve <n>`, W's differences, and the raw calls for a scene's own reading. */
export interface ClaimObservation {
  readonly solves: Record<string, ClaimSolve>;
  readonly differences: string[];
  /** Each Solve's view call with its records, in order. */
  readonly calls: readonly {
    readonly label: string;
    readonly call: ViewCall;
    readonly evaluations: readonly EvaluationRecord[];
    readonly comparisons: ReturnType<typeof armClaimsProbe>['comparisons'];
    readonly replays: readonly ReplayRecord[];
  }[];
}

/**
 * Run a scene with judge W and read, after every Solve, the slice 6 facts at the given pointers
 * together with the register evaluations and loop replays of that Solve. The journal's sets are
 * copied when the view starts, after the root output is read.
 * @param scene - The scene
 * @param pointers - Pointers whose facts are read
 * @returns The record of every Solve
 */
export async function observeClaims(
  scene: CorpusScene,
  pointers: readonly string[],
): Promise<ClaimObservation> {
  const lists = armClaimsProbe();
  const solves: Record<string, ClaimSolve> = {};
  const calls: ClaimObservation['calls'][number][] = [];
  let computedAtStart = new Set<string>();
  let registerTargetsAtStart = new Set<string>();
  unpublishedCloses = 0;
  try {
    const { differences } = await observeFullWalk(scene, {
      onViewStart: (call) => {
        void call.solution.root.output;
        computedAtStart = new Set(call.journal?.computed);
        registerTargetsAtStart = new Set(call.journal?.registerTargets);
      },
      inspect: (call, label) => {
        const evaluations = lists.evaluations.splice(0);
        const comparisons = lists.comparisons.splice(0);
        const replays = lists.replays.splice(0);
        calls.push({ label, call, evaluations, comparisons, replays });
        const slots = readSlotPointers(call);
        const layouts = unpublishedCloses + 1;
        unpublishedCloses = 0;
        solves[label] = {
          layouts,
          ...readSolveFacts(call, pointers, computedAtStart),
          registerTargetsAtStart: pointers.filter((pointer) => registerTargetsAtStart.has(pointer)),
          evaluations: evaluations
            .filter(({ slot }) => pointers.includes(slots.get(slot) ?? ''))
            .map(({ slot, changed, register }) =>
              `${slots.get(slot)} changed ${changed} isFormula ${register?.isFormula ?? 'none'}`),
          replays: replays.map(({ slots: members, isReplayed }) =>
            `${members.map((slot) => slots.get(slot) ?? slot).join(',')} replayed ${isReplayed}`),
          detail: readClaimDetail(call, pointers, slots, comparisons),
        };
      },
    });
    return { solves, differences, calls };
  } finally {
    disarmClaimsProbe();
  }
}

/**
 * Pointers of the slots a Solve's readings hold, the preceding view's included.
 * @param call - A view call after the product walk
 * @returns Pointer by slot
 */
export function readSlotPointers(call: ViewCall): Map<string, string> {
  const slots = new Map<string, string>();
  const readings: FieldReading[] = [
    ...(call.input.canonicalBindings?.previous?.fields.values() ?? []),
    ...(call.product?.view.fields.values() ?? []),
  ];
  for (const reading of readings) if (reading.slot) slots.set(reading.slot, readPointer(reading));
  return slots;
}

/** Own keys of an object value, or `-` for any other value. */
const valueKeys = (value: unknown) =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.keys(value).join(',') : '-';

/** JSON of a model value, with `undefined` spelled out. */
const json = (value: unknown) => (value === undefined ? 'undefined' : JSON.stringify(value));

/**
 * The facts the prover's scenes name, at the asked pointers, after the product walk: lifetimes
 * per pointer, the register and `settings.derived`, the value's key order, the members that
 * differ from the held reading of the same lifetime by content or by identity only, the frames,
 * the demands, `loadTypes`, and the journal's directory sets.
 * @param call - A view call after both walks ran
 * @param pointers - Asked pointers
 * @param slots - Pointer by slot
 * @param comparisons - The register comparisons of the Solve, each written with its value's key order
 * @returns One line per fact
 */
export function readClaimDetail(
  call: ViewCall,
  pointers: readonly string[],
  slots: ReadonlyMap<string, string>,
  comparisons: readonly ComparisonRecord[],
): string[] {
  const product = call.product!;
  const previous = call.input.canonicalBindings?.previous?.fields;
  const lines: string[] = [];
  for (const pointer of pointers) {
    const readings = [...product.view.fields.values()].filter((reading) => readPointer(reading) === pointer);
    if (readings.length !== 1) lines.push(`${pointer} lifetimes ${readings.map(({ instance }) => `#${instance}`).join(',') || 'none'}`);
    for (const reading of readings) {
      const register = reading.slot ? call.solution.computed.get(reading.slot) : undefined;
      if (register)
        lines.push(`${pointer} register isFormula ${register.isFormula} value ${json(register.value)} error ${Boolean(register.evaluation?.error)}`);
      if (reading.settings?.derived) lines.push(`${pointer} settings.derived ${json(reading.settings.derived)}`);
      if (typeof reading.value === 'object' && reading.value !== null && !Array.isArray(reading.value))
        lines.push(`${pointer} value keys ${Object.keys(reading.value).join(',')}`);
      const before = previous?.get(reading.instance);
      if (!before) continue;
      if (before === reading) {
        lines.push(`${pointer} reading kept`);
        continue;
      }
      const members = Object.keys(reading);
      const byContent = members.filter((member) => !isSameContent(Reflect.get(before, member), Reflect.get(reading, member)));
      const byIdentity = members.filter((member) =>
        !byContent.includes(member) && !Object.is(Reflect.get(before, member), Reflect.get(reading, member)));
      lines.push(`${pointer} new reading; content ${byContent.join(',') || '-'}; identity only ${byIdentity.join(',') || '-'}`);
    }
    for (const frame of call.frames.filter((taken) => taken.pointer === pointer))
      lines.push(`${pointer} frame live ${frame.isLive} canAllocate ${frame.canAllocate} overwritten ${frame.isOverwritten}`);
  }
  for (const { previous: prior, result, answer } of comparisons)
    lines.push(`sameComputation ${result.key.declaration} ${answer}; previous ${prior ? `keys ${valueKeys(prior.value)}` : 'none'}; result keys ${valueKeys(result.value)}`);
  for (const [instance, reading] of previous ?? [])
    if (!product.view.fields.has(instance)) lines.push(`departed #${instance} at ${readPointer(reading)}`);
  for (const [slot, admission] of call.solution.demands ?? [])
    lines.push(`demand ${slots.get(slot) ?? slot} ${json(admission)}`);
  if (product.view.loadTypes) lines.push(`loadTypes ${[...product.view.loadTypes.keys()].join(',')}`);
  for (const part of ['entered', 'departed', 'moved'] as const)
    if (call.journal?.[part].size) lines.push(`journal.${part} ${[...call.journal[part]].join(',')}`);
  return lines;
}
