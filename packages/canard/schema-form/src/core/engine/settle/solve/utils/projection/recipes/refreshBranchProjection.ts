import { isArray } from '@winglet/common-utils/filter';

import { isPlainValueObject } from '../../../../utils/readings/isPlainValueObject';
import type {
  ProjectedField,
  UnboundProjectedField,
} from '../../../types/projectedField';
import type { ProjectionState } from '../../../types/projectionState';
import { assembleFieldProjection } from '../assembleFieldProjection';
import { interpretValue } from '../interpretValue';
import type { projectField } from '../projectField';
import { bindProjectedSchema } from '../utils/bindProjectedSchema';
import { replayBranchProjection } from './replayBranchProjection';
import type {
  ProjectionChange,
  ProjectionRecipe,
  ProjectionRecipes,
} from './projectionRecipe';

/**
 * Repair selected child contributions and produce a fresh branch reading.
 * @param state - Current fixed-layout registers
 * @param previous - Evidence including a branch from the preceding projection
 * @param change - Register requiring a new projection
 * @param recipes - Evidence belonging to the same layout
 * @param project - General field projector for dirty or uncertified child bindings
 * @returns A fresh branch, or absence when the source changed its own shape
 */
export function refreshBranchProjection(
  state: ProjectionState,
  previous: ProjectionRecipe,
  change: ProjectionChange,
  recipes: ProjectionRecipes,
  project: typeof projectField,
): ProjectedField | undefined {
  const { branch } = previous;
  if (!branch) return undefined;
  const { facts, kind, load, choices } = branch;
  const held = branch.readHeld();
  const accepted = interpretValue(held, facts.types);
  const object = isPlainValueObject(accepted) ? accepted : undefined;
  const array = isArray(accepted) ? accepted : undefined;
  if (
    (accepted !== undefined && (kind === 'object' ? !object : !array)) ||
    (kind === 'array' && array?.length !== branch.inputLength)
  )
    return undefined;

  const contributions = branch.contributions.map(
    replayBranchProjection(state, object, array, load, project, (child, supplied) => {
      const { field } = child;
      const sameSupply =
        field.source.storage !== undefined || Object.is(child.supplied, supplied);
      const evidence = sameSupply ? recipes.get(field) : undefined;
      const isTarget = change.targets.has(field.pointer);
      const isGateChanged =
        change.decision !== undefined &&
        (isTarget || evidence?.gateKeys?.has(change.decision));
      if (isGateChanged || !evidence) return undefined;
      if (isTarget) return evidence.projectLeaf?.(state);
      return evidence.branch
        ? refreshBranchProjection(state, evidence, change, recipes, project)
        : field;
    }),
  );
  const { publicChildren, value, output, loadChildren } =
    assembleFieldProjection(contributions, {
      shape:
        kind === 'object'
          ? { kind, input: object, readEntries: () => branch.entries }
          : { kind, input: array, retainedCount: branch.retainedCount },
      choices,
      isLive: facts.isLive,
      isRoot: facts.pointer === '',
      isOpaque: false,
      indexesLoadChildren: facts.loadChildren !== undefined,
      composesClosure: false,
    });
  const nextFacts: UnboundProjectedField = {
    ...facts,
    held,
    raw: held,
    value,
    output,
    ...(loadChildren && { loadChildren }),
    children: publicChildren,
  };
  const projection = bindProjectedSchema(nextFacts);
  recipes.set(projection, {
    gateKeys: previous.gateKeys,
    branch: { ...branch, facts: nextFacts, contributions },
  });
  return projection;
}
