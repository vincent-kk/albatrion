import { runScene } from '../corpus/runScene';
import type { CorpusScene } from '../corpus/types';
import { disarmEngineProbe, engineProbe } from '../probe/engineProbe';

/**
 * Scene h's probe: after every operation count the entries of `state.sources` below the root
 * whose slot no live reading of the committed view holds (design 4's `storedNotLive`).
 * @param scene - Corpus scene to run
 * @returns One line per operation with a nonzero count
 */
export async function observeInactiveSources(
  scene: CorpusScene,
): Promise<string[]> {
  const counts: string[] = [];
  let step = '';
  engineProbe.onOperation = (state) => {
    const live = new Set<string>();
    for (const reading of state.baseline.fields.values())
      if (reading.slot !== undefined) live.add(reading.slot);
    let stored = 0;
    for (const source of state.sources.values())
      if (source.parentSlot !== undefined && !live.has(source.slot)) stored++;
    if (stored) counts.push(`${step}: ${stored}`);
  };
  try {
    await runScene(scene, (next) => {
      step = next;
    });
  } finally {
    disarmEngineProbe();
  }
  return counts;
}
