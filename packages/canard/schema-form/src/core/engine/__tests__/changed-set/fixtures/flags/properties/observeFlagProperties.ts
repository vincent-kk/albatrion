import type { FieldReading } from '../../../../../settle/types/solvedState';
import type { CorpusScene } from '../../corpus/types';
import { readPointer } from '../../journal/observeJournal';
import type { ViewCall } from '../../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../../fullWalk/observeFullWalk';
import { readProductFlagEvaluations } from '../../fullWalk/readProductFlagEvaluations';
import type { FlagSite } from './types';

/** Flags of a field that selects no flag control. */
const NO_FLAGS = { visible: true, readOnly: false, disabled: false };

/** What a Solve that ends in a budget error is expected to give, from the reference interpreter. */
export interface BlockedExpectation {
  /** Flags by pointer; a pointer absent here has no flag control (all default). */
  readonly flags: ReadonlyMap<string, FieldReading['flags']>;
  /** Schema paths of the flag failures, sorted. */
  readonly failures: readonly string[];
}

/** Options of one property observation. */
export interface PropertyOptions {
  /** The reference's expectation for the budget Solve of an operation (0 = the load). */
  readonly blocked?: (ordinal: number) => BlockedExpectation | undefined;
  /** Flags with twin gates, for P5; the probe log names their calls `t <id>`. */
  readonly twins?: { readonly sites: readonly FlagSite[]; readonly log: readonly string[] };
}

/** What P1, P2, P4 and P5 record for one scene: one line per violation, and how much was checked. */
export interface PropertyRecord {
  /** P1: a live field's flags differ from the full evaluation (or from the reference when blocked). */
  readonly p1: string[];
  /** P2: the failing flag occurrences differ from the full evaluation's (or the reference's). */
  readonly p2: string[];
  /** P4: a reading whose flags changed is not named by the journal. */
  readonly p4: string[];
  /** P5: a flag result changed in a Solve that did not call its twin gate. */
  readonly p5: string[];
  /** Solves compared, Solves that ended in a budget error, readings whose flags changed, twin checks. */
  readonly counts: { solves: number; blocked: number; changed: number; twins: number };
}

/** The ordinal of the operation a label `<step> solve <n>` names: 0 for the load. */
const readOrdinal = (label: string) => (label.startsWith('load') ? 0 : Number.parseInt(label, 10));

/** JSON of a field's flags. */
const show = (flags: FieldReading['flags'] | undefined) => JSON.stringify(flags ?? NO_FLAGS);

/** Failing product flag occurrences of a Solve as `declaration at pointer`, sorted. */
const readProductFailures = (call: ViewCall) =>
  readProductFlagEvaluations(call, call.product!)
    .filter(({ error }) => error !== undefined)
    .map(({ declaration, instance }) => `${declaration} at ${pointerOf(call, instance)}`)
    .sort();

/** The pointer of a lifetime of the Solve's product view. */
const pointerOf = (call: ViewCall, instance: number) => {
  const reading = call.product!.view.fields.get(instance);
  return reading ? readPointer(reading) : `#${instance}`;
};

/**
 * Run a scene with judge W's probe and check P1, P2, P4 and P5 of design-flags-as-readers
 * section 5 (b) in every Solve, under decisions.md "Flags are computed only when what they read
 * changed". The frozen walk evaluates every flag at every live field on the same solution, so it
 * is the full evaluation; a Solve that ends in a budget error is judged against the reference
 * interpreter instead (a blocked flag contributes nothing, D137).
 * @param scene - Scene to run
 * @param options - Reference expectations of blocked Solves, and the twin gates of P5
 * @returns The violations and the counts of what was checked
 */
export async function observeFlagProperties(
  scene: CorpusScene,
  options: PropertyOptions = {},
): Promise<PropertyRecord> {
  const record: PropertyRecord = {
    p1: [], p2: [], p4: [], p5: [],
    counts: { solves: 0, blocked: 0, changed: 0, twins: 0 },
  };
  let named: ReadonlySet<string> = new Set();
  let logStart = 0;
  await observeFullWalk(scene, {
    onViewStart: (call) => {
      void call.solution.root.output;
      named = new Set([...(call.journal?.computed ?? []), ...(call.journal?.registerTargets ?? [])]);
    },
    inspect: (call, label) => {
      const product = call.product!;
      const frozen = call.frozen!;
      const { exhausted, lineageFailure, arrayFailure } = call.solution;
      const isComplete = exhausted.length === 0 && !lineageFailure && !arrayFailure;
      record.counts.solves++;
      const expected = isComplete ? undefined : options.blocked?.(readOrdinal(label));
      if (!isComplete) record.counts.blocked++;
      if (!isComplete && !expected && frozen.flagEvaluations.length > 0)
        record.p1.push(`${label}: a blocked Solve with flags has no reference expectation`);
      for (const [instance, reading] of product.view.fields) {
        const pointer = readPointer(reading);
        const want = expected
          ? show(expected.flags.get(pointer))
          : show(frozen.view.fields.get(instance)?.flags);
        if (show(reading.flags) !== want)
          record.p1.push(`${label} ${pointer || '/'} ${show(reading.flags)} expected ${want}`);
      }
      const failures = readProductFailures(call);
      const wanted = expected
        ? [...expected.failures]
        : frozen.flagEvaluations
            .filter(({ error }) => error !== undefined)
            .map(({ declaration, instance }) => `${declaration} at ${pointerOf(call, instance)}`)
            .sort();
      const productFailures = expected ? failures.map((line) => line.split(' at ')[0]) : failures;
      if (JSON.stringify(productFailures) !== JSON.stringify(wanted))
        record.p2.push(`${label} ${JSON.stringify(productFailures)} expected ${JSON.stringify(wanted)}`);
      const previous = call.input.canonicalBindings?.previous?.fields;
      const calls = options.twins?.log.slice(logStart) ?? [];
      logStart = options.twins?.log.length ?? 0;
      if (!previous) return;
      for (const [instance, reading] of product.view.fields) {
        const before = previous.get(instance);
        if (!before || show(before.flags) === show(reading.flags)) continue;
        record.counts.changed++;
        const pointer = readPointer(reading);
        if (!named.has(pointer))
          record.p4.push(`${label} ${pointer || '/'} ${show(before.flags)} -> ${show(reading.flags)}`);
        if (!isComplete) continue;
        for (const site of options.twins?.sites ?? []) {
          if (!site.hasTwin || !new RegExp(site.hosts).test(pointer)) continue;
          if (before.flags.visible === reading.flags.visible) continue;
          record.counts.twins++;
          if (!calls.includes(`t ${site.id}`))
            record.p5.push(`${label} ${pointer}: flag ${site.id} changed without its twin`);
        }
      }
    },
  });
  return record;
}
