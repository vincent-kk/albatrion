import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { disarmEngineProbe } from '../probe/engineProbe';
import { clearStageProbe, stageProbe } from './stageProbe';

/** What the stage mocks recorded for one scene, by step. */
export interface StageObservation {
  /** Empty-item markers installed, as `<step>: <path>`. */
  readonly emptyItems: string[];
  /** Commits where a departure setting wrote a source, as `<step>: <written slots>`. */
  readonly departureWrites: string[];
  /** Defaults selected, as `<step>: <path> load <bool> entered <bool>`. */
  readonly defaults: string[];
  /** Seeded readers of every layout, as `<step>: <counts>`. */
  readonly seeds: string[];
}

/**
 * Run a scene and collect what the stage mocks recorded during each step.
 * @param scene - Scene to run
 * @returns The records, each prefixed by its step
 */
export async function observeStages(
  scene: CorpusScene,
): Promise<StageObservation> {
  const observation: StageObservation = {
    emptyItems: [],
    departureWrites: [],
    defaults: [],
    seeds: [],
  };
  let step = '';
  const flush = () => {
    for (const path of stageProbe.emptyItems)
      observation.emptyItems.push(`${step}: ${path}`);
    for (const count of stageProbe.departureWrites)
      observation.departureWrites.push(`${step}: ${count}`);
    for (const { path, hasLoad, hasEntered } of stageProbe.defaults)
      observation.defaults.push(
        `${step}: ${path} load ${hasLoad} entered ${hasEntered}`,
      );
    if (stageProbe.seeds.length)
      observation.seeds.push(`${step}: ${stageProbe.seeds.join(',')}`);
    clearStageProbe();
  };
  clearStageProbe();
  try {
    await runScene(scene, (next) => {
      flush();
      step = next;
    });
    flush();
  } finally {
    disarmEngineProbe();
  }
  return observation;
}
