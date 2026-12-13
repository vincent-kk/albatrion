import type { ProjectedField } from '../../../settle/solve/types/projectedField';
import { createProverScenes } from './claims/createProverScenes';
import type { CorpusScene } from './corpus/types';
import type { ViewCall } from './fullWalk/fullWalkProbe';
import { observeFullWalk } from './fullWalk/observeFullWalk';
import { engineProbe } from './probe/engineProbe';

export const prover = createProverScenes();

/** One Solve: its view call, the pointers the journal names and the projected fields computed, both when the view starts. */
export interface ReadingSolve {
  readonly label: string;
  readonly call: ViewCall;
  readonly named: ReadonlySet<string>;
  readonly computed: ReadonlySet<object>;
}

/** Run a scene with W; return each Solve's record. */
export async function observeSolves(scene: CorpusScene): Promise<{ solves: ReadingSolve[]; differences: string[] }> {
  const solves: ReadingSolve[] = [];
  let named: ReadonlySet<string> = new Set();
  let computed: ReadonlySet<object> = new Set();
  const { differences } = await observeFullWalk(scene, {
    onViewStart: (call) => {
      void call.solution.root.output;
      named = new Set([...(call.journal?.computed ?? []), ...(call.journal?.registerTargets ?? [])]);
      computed = new Set(engineProbe.computed ?? []);
    },
    inspect: (call, label) => solves.push({ label, call, named, computed }),
  });
  return { solves, differences };
}

/** Every projected field of a solution, in pre-order. */
export function readProjected(root: ProjectedField): ProjectedField[] {
  const fields: ProjectedField[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const field = stack.pop()!;
    fields.push(field);
    for (let index = field.children.length - 1; index >= 0; index--) stack.push(field.children[index]);
  }
  return fields;
}

/** The opening facts of one Solve: loadProtection, the load lists and every carrier of an openingLoad. */
export function readOpening({ label, call, computed }: ReadingSolve): string {
  const { view } = call.product!;
  const carriers = readProjected(call.solution.root).filter((field) => field.openingLoad !== undefined);
  return [
    label,
    `loadProtection ${view.loadProtection ? JSON.stringify(view.loadProtection.scopes) : 'none'}`,
    `loadTypes ${view.loadTypes ? [...view.loadTypes.keys()].join(',') : 'none'}`,
    `strategyOpenings ${view.strategyOpenings?.length ?? 0}`,
    `openingLoad computed ${carriers.filter((field) => computed.has(field)).map(({ pointer }) => pointer).join(',') || '-'}`,
    `openingLoad not computed ${carriers.filter((field) => !computed.has(field)).map(({ pointer }) => pointer).join(',') || '-'}`,
  ].join(' | ');
}
