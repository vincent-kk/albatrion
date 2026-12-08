import type { InstanceId } from '../../../../settle/types/address';
import type { FieldReading } from '../../../../settle/types/solvedState';
import type { CorpusScene } from '../corpus/types';
import { type Candidates, type FrameCause, readReached } from '../fullWalk/observeCandidates';
import type { ProductView } from '../fullWalk/fullWalkProbe';
import { observeFullWalk } from '../fullWalk/observeFullWalk';
import { readPointer } from '../journal/observeJournal';
import { isSameContent } from '../readings/isSameContent';

/** What the journal-only premise pin records for one scene. */
export interface JournalOnlyObservation {
  /** Solves with a held view. */
  readonly heldSolves: number;
  /** Occurrences that changed or emitted, over the held Solves. */
  readonly changed: number;
  /** Changes outside the journal and the frame rule, by class. */
  readonly counts: Record<'alpha' | 'beta' | 'flags' | 'other', number>;
  /** `<step> solve <n> <pointer> <class> <reason>` for every change outside; OTHER lines carry both values. */
  readonly outside: string[];
  /** W's differences in the same run. */
  readonly differences: string[];
}

/** JSON of a value, with `undefined` spelled out and long values cut. */
const show = (value: unknown) => {
  const text = value === undefined ? 'undefined' : JSON.stringify(value);
  return text.length > 120 ? `${text.slice(0, 117)}...` : text;
};

/** Advances of a result by the pointer they name, with the kind. */
function readAdvances(product: ProductView, fields: ReadonlyMap<InstanceId, FieldReading>): Map<string, string> {
  const advances = new Map<string, string>();
  for (const { instance } of product.derivedAdvance) {
    const reading = fields.get(instance);
    if (reading) advances.set(readPointer(reading), 'derived advance');
  }
  for (const advance of product.lineageAdvances) {
    if (advance.kind === 'charged') {
      const reading = fields.get(advance.demand.instance);
      advances.set(reading ? readPointer(reading) : `#${advance.demand.instance}`, 'charged advance');
    } else {
      const source = advance.kind === 'created' ? advance.instance.source : advance.source;
      advances.set(source.path.length ? `/${source.path.join('/')}` : '', `${advance.kind} advance`);
    }
  }
  return advances;
}

/**
 * The premise pin restricted to the journal: at each Solve with a held view, the candidates are
 * `journal.computed` and `journal.registerTargets` when the view starts, nothing else (no emitters,
 * no terminal hosts, no key edits, no demands); the frame rule of the premise pin (S-visits and array
 * edges) then reaches below them. Every change outside is classed: alpha, a lifetime the operation
 * wrote from the preceding advance (a key edit of the lifetime, or a source edit at its slot, after a
 * Solve whose advance named the occurrence); beta, a created or charged advance at a not live or
 * demanded occurrence; flags, a reading whose only changed member is `flags`; other, anything else.
 * @param scene - Corpus scene
 * @param emptiesJournal - Mutation: take no candidate at all, so every change not below the root's frame rule is outside
 * @param dropped - Mutation: the frame rule without this cause
 * @returns The record of the scene
 */
export async function observeJournalOnly(
  scene: CorpusScene,
  emptiesJournal = false,
  dropped?: FrameCause,
): Promise<JournalOnlyObservation> {
  const advancesByView = new WeakMap<object, Map<string, string>>();
  const outside: string[] = [];
  const counts = { alpha: 0, beta: 0, flags: 0, other: 0 };
  let heldSolves = 0;
  let changed = 0;
  let candidates: Candidates | undefined;
  const { differences } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      void call.solution.root.output;
      candidates = {
        pointers: emptiesJournal
          ? new Set()
          : new Set([...(call.journal?.computed ?? []), ...(call.journal?.registerTargets ?? [])]),
        slots: new Set(),
      };
    },
    inspect: (call, label) => {
      const product = call.product!;
      const fields = product.view.fields;
      const advances = readAdvances(product, fields);
      advancesByView.set(fields, advances);
      const bindings = call.input.canonicalBindings;
      const previous = bindings?.previous?.fields;
      if (!candidates || !previous || !advancesByView.has(previous)) return;
      heldSolves++;
      const precedingAdvances = advancesByView.get(previous)!;
      const heldByPointer = new Map([...previous.values()].map((reading) => [readPointer(reading), reading]));
      const reasons = new Map<string, { reason: string; members: string[]; reading?: FieldReading; before?: FieldReading }>();
      for (const [instance, reading] of fields) {
        const before = previous.get(instance);
        const pointer = readPointer(reading);
        if (!before) reasons.set(pointer, { reason: 'entered', members: [], reading });
        else if (!isSameContent(before, reading)) {
          const members = Object.keys(reading).filter((member) => !isSameContent(Reflect.get(before, member), Reflect.get(reading, member)));
          reasons.set(pointer, { reason: `reading changed: ${members.join(', ')}`, members, reading, before });
        }
      }
      for (const [pointer, reason] of advances) if (!reasons.has(pointer)) reasons.set(pointer, { reason, members: [] });
      changed += reasons.size;
      const reached = readReached(fields, heldByPointer, candidates, product, dropped);
      const livePointers = new Set([...fields.values()].map(readPointer));
      for (const [pointer, { reason, members, reading, before }] of reasons) {
        if (reached.has(pointer)) continue;
        const instance = reading?.instance ?? heldByPointer.get(pointer)?.instance;
        const slot = reading?.slot ?? heldByPointer.get(pointer)?.slot;
        const isWritten = (instance !== undefined && bindings?.keyEdits?.has(instance) === true) ||
          (slot !== undefined && (bindings?.edits.has(slot) === true || bindings?.installedEdits?.has(slot) === true));
        const kind = advances.get(pointer);
        const isBeta = (kind === 'created advance' && !livePointers.has(pointer)) || kind === 'charged advance';
        const flagsOnly = members.length === 1 && members[0] === 'flags';
        const which = isWritten && precedingAdvances.has(pointer) ? 'alpha' : isBeta ? 'beta' : flagsOnly ? 'flags' : 'other';
        counts[which]++;
        const values = which === 'other' && before && reading
          ? ` | ${members.map((member) => `${member} ${show(Reflect.get(before, member))} -> ${show(Reflect.get(reading, member))}`).join('; ')}`
          : '';
        outside.push(`${label} ${pointer} ${which.toUpperCase()} ${reason}${values}`);
      }
    },
  });
  return { heldSolves, changed, counts, outside, differences };
}
