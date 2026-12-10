import type { FieldReading } from '../../../settle/types/solvedState';
import type { CorpusScene } from './corpus/types';
import { observeFullWalk } from './fullWalk/observeFullWalk';
import { staleRowsProbe } from './staleRows/staleRowsProbe';

/** One published reading without lifetimes, so a fresh load can be compared with it. */
export const readPublished = (fields: ReadonlyMap<number, FieldReading>) =>
  [...fields.values()].map((reading) => ({
    path: reading.path.join('/'),
    strategy: reading.strategy,
    value: reading.value,
    output: reading.output,
    flags: reading.flags,
    types: reading.types,
    selected: reading.selectedDeclarationIds,
  }));

/** What one scene showed: the Solves where the premise held, each with its verdicts. */
export interface SceneRecord {
  /** Repairs without a checkpoint that changed a live container's public children. */
  repairsChangingChildren: number;
  /** Containers served from the preceding rows. */
  served: number;
  /** Solves where a container a repair changed was later served from the rows. */
  premiseSolves: number;
  /** Premise Solves compared with a fresh load (the last Solve of its step, when a mount is given). */
  freshCompared: number;
  premise: string[];
  freshDifferences: string[];
  walkDifferences: string[];
}

/**
 * Run one scene and judge every Solve where a container changed by a repair is later served from
 * the rows: against a fresh load of the data after its step, and against the frozen full walk.
 */
export async function observeScene(scene: CorpusScene, mount?: (data: unknown) => ReturnType<CorpusScene['mount']>): Promise<SceneRecord> {
  const record: SceneRecord = { repairsChangingChildren: 0, served: 0, premiseSolves: 0, freshCompared: 0, premise: [], freshDifferences: [], walkDifferences: [] };
  const changedAt = new Map<string, string>();
  const premiseSolves: { label: string; published: ReturnType<typeof readPublished>; step: string }[] = [];
  const values = new Map<string, unknown>();
  const lastSolveOfStep = new Map<string, string>();
  staleRowsProbe.reset();
  const { differences } = await observeFullWalk(scene, {
    inspect: (call, label) => {
      lastSolveOfStep.set(label.replace(/ solve \d+$/, ''), label);
      const { repairs, served } = staleRowsProbe.take();
      let holds = false;
      for (const container of served) {
        record.served++;
        const changed = changedAt.get(container.pointer);
        if (changed !== undefined) {
          holds = true;
          record.premise.push(
            `${label}: ${container.pointer || '/'} served from rows, changed by a repair in ${changed}; ` +
            `served children [${container.children().join(', ')}]`,
          );
        }
      }
      for (const repair of repairs) {
        if (repair.checkpoint) continue;
        for (const pointer of new Set([...repair.before.keys(), ...repair.after.keys()])) {
          const before = repair.before.get(pointer);
          const after = repair.after.get(pointer);
          if (!after?.isLive || before?.children === after.children) continue;
          record.repairsChangingChildren++;
          changedAt.set(pointer, label);
          record.premise.push(`${label}: repair changed ${pointer || '/'} [${before?.children ?? 'absent'}] -> [${after.children}]`);
        }
      }
      if (holds) record.premiseSolves++;
      if (holds) premiseSolves.push({ label, published: readPublished(call.product!.view.fields), step: label.replace(/ solve \d+$/, '') });
    },
    afterStep: (root, step) => values.set(step, structuredClone(root.value)),
  });
  record.walkDifferences.push(...differences.filter((line) => premiseSolves.some(({ label }) => line.startsWith(`${label} `))));
  for (const { label, published, step } of premiseSolves) {
    const lastOfStep = lastSolveOfStep.get(step) === label;
    if (!mount || !lastOfStep || !values.has(step)) continue;
    record.freshCompared++;
    const data = values.get(step);
    let fresh: ReturnType<typeof readPublished> | undefined;
    await observeFullWalk(
      { name: `${scene.name} fresh`, mount: () => mount(data), steps: [] },
      { inspect: (call) => { fresh = readPublished(call.product!.view.fields); } },
    );
    staleRowsProbe.take();
    if (JSON.stringify(fresh) !== JSON.stringify(published))
      record.freshDifferences.push(`${label} data ${JSON.stringify(data)}: published ${JSON.stringify(published)} fresh ${JSON.stringify(fresh)}`);
  }
  return record;
}
