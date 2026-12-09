import type { SettlementState } from '../../../../settle/types/settlementState';
import type { SolveInput } from '../../../../settle/types/solve';
import type { FieldReading } from '../../../../settle/types/solvedState';
import { sourceSlot } from '../../../../settle/utils/sources/sourceSlot';
import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { readPointer } from '../journal/observeJournal';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';
import { isSameContent } from '../readings/isSameContent';

/** What scene 3 records for one corpus scene. */
export interface FixedPointObservation {
  /** Members of a committed reading whose content a fresh Solve does not reproduce. */
  readonly differences: string[];
  /** Operations checked, so that an empty comparison is visible. */
  readonly operations: number;
  /** Readings compared across all checked operations. */
  readonly readings: number;
}

/** Short text of a member value for a recorded difference. */
const show = (value: unknown): string =>
  value === undefined
    ? 'absent'
    : (JSON.stringify(value) ?? String(value)).slice(0, 120);

/**
 * The input of one Solve on the committed sources and memory with nothing held:
 * no canonical bindings, no load, no writes and no working journals.
 * @param state - Settled mount after an operation
 * @returns A general-path Solve input over the committed state
 */
export const readCommittedSolveInput = (
  state: SettlementState,
): SolveInput => ({
  blueprint: state.blueprint,
  context: state.context,
  sources: new Map(state.sources),
  memory: new Map(state.memory),
  resolveSourceSlot: sourceSlot,
  previouslyLiveInstances: new Set(state.baseline.fields.keys()),
  nextInstance: state.nextInstance,
  invalidatedAncestors: [],
  provenance: [],
  lineage: new Map(),
  disableAutomaticWrites: state.disableAutomaticWrites,
  predicate: state.predicate,
});

/**
 * Scene 3's probe: after every operation run one more Solve on the committed state with nothing
 * held and compare every member of every reading with `state.baseline.fields` by content.
 * @param scene - Corpus scene to run
 * @param editFresh - Changes the fresh readings before comparison, for a mutation run
 * @returns The differing members by operation, address and member
 */
export async function observeFixedPoint(
  scene: CorpusScene,
  editFresh?: (fields: Map<number, FieldReading>) => void,
): Promise<FixedPointObservation> {
  const observation = {
    differences: [] as string[],
    operations: 0,
    readings: 0,
  };
  let step = '';
  let operationInStep = 0;
  engineProbe.onOperation = (state) => {
    const at = `${step} operation ${++operationInStep}`;
    if (state.diagnostic) {
      observation.differences.push(`${at} ends at a diagnostic`);
      return;
    }
    const result = engineProbe.actualSolve!(readCommittedSolveInput(state));
    if (result.kind !== 'solved') {
      observation.differences.push(`${at} fresh Solve ends in ${result.kind}`);
      return;
    }
    observation.operations++;
    const fresh = new Map(result.view.fields);
    editFresh?.(fresh);
    const committed = state.baseline.fields;
    for (const [instance, reading] of committed) {
      observation.readings++;
      const again = fresh.get(instance);
      const pointer = readPointer(reading) || '/';
      if (!again) {
        observation.differences.push(
          `${at} ${pointer} absent from the fresh Solve`,
        );
        continue;
      }
      for (const member of new Set([
        ...Object.keys(reading),
        ...Object.keys(again),
      ]))
        if (
          !isSameContent(
            Reflect.get(reading, member),
            Reflect.get(again, member),
          )
        )
          observation.differences.push(
            `${at} ${pointer} ${member}: committed ${show(Reflect.get(reading, member))}, fresh ${show(Reflect.get(again, member))}`,
          );
    }
    for (const [instance, reading] of fresh)
      if (!committed.has(instance))
        observation.differences.push(
          `${at} ${readPointer(reading) || '/'} only in the fresh Solve`,
        );
  };
  try {
    await runScene(scene, (next) => {
      step = next;
      operationInStep = 0;
    });
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
