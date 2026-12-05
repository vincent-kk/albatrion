import { isArray } from '@winglet/common-utils/filter';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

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
import { markHeldScalar } from './markHeldScalar';
import { repairBranchContributions } from './repairBranchContributions';
import { requiresChildReplay } from './indexReplayChildren';
import type {
  BranchRecipe,
  ProjectionChange,
  ProjectionRecipes,
} from './projectionRecipe';

/**
 * Repair selected child contributions and produce a fresh branch reading.
 * @param state - Current fixed-layout registers
 * @param branch - Branch evidence from the preceding projection
 * @param gateKeys - Decisions that can change this branch's own selection
 * @param change - Register requiring a new projection
 * @param recipes - Evidence belonging to the same layout
 * @param project - General field projector for dirty or uncertified child bindings
 * @param heldRevision - Captured visibility for any child opened from this projection
 * @returns A fresh branch, or absence when the source changed its own shape
 */
export function refreshBranchProjection(
  state: ProjectionState,
  branch: BranchRecipe,
  gateKeys: ReadonlySet<string> | undefined,
  change: ProjectionChange,
  recipes: ProjectionRecipes,
  project: typeof projectField,
  heldRevision = state.heldSupply?.revision ?? 0,
): ProjectedField | undefined {
  const { facts, kind, load, choices } = branch;
  const held = branch.readHeld(state);
  const accepted = interpretValue(held, facts.types);
  const object = isPlainValueObject(accepted) ? accepted : undefined;
  const array = isArray(accepted) ? accepted : undefined;
  if (
    (accepted !== undefined && (kind === 'object' ? !object : !array)) ||
    (kind === 'array' && array?.length !== branch.inputLength)
  )
    return undefined;

  const replay = replayBranchProjection(state, object, array, load, project, (child, supplied) => {
      if (child.pointer !== undefined && change.targets.has(child.pointer)) return undefined;
      const { field } = child;
      const sameSupply =
        field.source.storage !== undefined || Object.is(child.supplied, supplied);
      const evidence = sameSupply ? recipes.get(field) : undefined;
      const isTarget = change.targets.has(field.pointer);
      const isGateChanged =
        change.decision !== undefined &&
        (isTarget || evidence?.gateKeys?.has(change.decision));
      if (isTarget || isGateChanged || !evidence) return undefined;
      return evidence.branch
        ? refreshBranchProjection(state, evidence.branch, evidence.gateKeys, change, recipes, project)
        : field;
    });
  const { contributions, replayChildren, refreshed } =
    repairBranchContributions(branch, change, recipes, object, replay);
  const assembly = assembleFieldProjection(contributions, {
      shape:
        kind === 'object'
          ? { kind, input: object, entries: branch.entries }
          : { kind, input: array, retainedCount: branch.retainedCount },
      choices,
      objectRoutes: branch.objectRoutes,
      arrayRoutes: branch.arrayRoutes,
      loadRoutes: change.decision === undefined ? branch.loadRoutes : undefined,
      readVersionChild: openChildVersion(state, recipes, project, refreshed, heldRevision),
      isLive: facts.isLive,
      pointer: facts.pointer,
      isOpaque: false,
      indexesLoadChildren:
        state.input.load !== undefined && state.input.blueprint.capabilities.hasDerive,
      composesClosure: false,
    });
  const { loadChildren } = assembly;
  const nextFacts: UnboundProjectedField = {
    ...facts,
    held,
    raw: held,
    loadChildren,
    children: EMPTY_ARRAY,
  };
  const projection = bindProjectedSchema(nextFacts, assembly);
  recipes.set(projection, {
    gateKeys,
    branch: {
      ...branch, facts: nextFacts, contributions, objectInput: object, replayChildren,
      loadRoutes: assembly.loadRoutes,
    },
  });
  return projection;
}

/** A deferred child already has fixed bindings and sees no register edit. */
const unchangedRoutes: ProjectionChange = { targets: new Set() };

/** Read an unaffected branch once without retaining the preceding parent version. */
function openChildVersion(
  state: ProjectionState,
  recipes: ProjectionRecipes,
  project: typeof projectField,
  refreshed: ReadonlySet<ProjectedField>,
  revision: number,
): (field: ProjectedField) => ProjectedField {
  const versions = new WeakMap<ProjectedField, ProjectedField>();
  const supplies = state.heldSupply;
  return (field) => {
    const existing = versions.get(field);
    if (existing) return existing;
    const recipe = recipes.get(field);
    const current = supplies?.hasSupply(field, revision)
      ? markHeldScalar(field, recipes)
      : recipe?.branch && (supplies?.hasDescendant(field.pointer, revision) ||
        (!refreshed.has(field) && !requiresChildReplay(recipes, field)))
        ? refreshBranchProjection(state, recipe.branch, recipe.gateKeys, unchangedRoutes, recipes, project, revision) ?? field
        : field;
    if (current === field) return field;
    versions.set(field, current);
    return current;
  };
}
