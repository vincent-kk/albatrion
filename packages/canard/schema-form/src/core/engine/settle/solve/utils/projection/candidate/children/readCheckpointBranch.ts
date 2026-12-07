import { appendArrayEntry } from '../../../../../utils/sources/appendArrayEntry';
import { sourceSlot } from '../../../../../utils/sources/sourceSlot';
import { sameModelValue } from '../../../../../utils/readings/sameModelValue';
import type { ModelValue } from '../../../../../types/modelData';
import type { FieldPath } from '../../../../../types/address';
import type { ModelObject } from '../../../../types/modelObject';
import type { ProjectedField } from '../../../../types/projectedField';
import type { ProjectionState } from '../../../../types/projectionState';
import { hasOwnProperty } from '@winglet/common-utils/lib';
import type { projectField } from '../../projectField';
import { findProjectedField } from '../../findProjectedField';
import type { ChildFrontier } from '../../discovery/childFrontier';
import { PageContributions } from '../../recipes/PageContributions';
import type { ChildContribution, ChildRoute, ProjectionRecipe } from '../../recipes/projectionRecipe';
import { installedRouteSources } from '../../recipes/installedRouteSources';
import { ensureProjectionRecipes } from '../../recipes/ensureProjectionRecipes';
import { readProjectionGateKeys } from '../../projectField/readProjectionGateKeys';
import { prepareChildProjectionBindings } from '../../utils/prepareChildProjectionBindings';
import { projectChild } from '../../utils/projectChild';
import type { CheckpointRow, GroupedCheckpointRange } from '../rows/CheckpointRow';
import type { CheckpointLineage } from '../rows/CheckpointLineage';
import { sameCheckpointLineage } from '../rows/utils/sameCheckpointLineage';
import { CheckpointContribution } from './CheckpointContribution';
import { OccurrenceFlag } from '../rows/CheckpointRow';
import type { CheckpointVersion } from '../rows/CheckpointRows';
import type { CandidateBranch, CandidateChildBindings } from './candidateBranch';
import { readCheckpointScalar } from '../readings/readCheckpointScalar';
import { readCheckpointContainer } from './readCheckpointContainer';
import { sameCandidateDeclaration } from '../rows/sameCandidateDeclaration';
import { sameIdentityContainer } from '../../../identity/sameIdentityContainer';

/** Page-backed grouping that can preserve ordered geometry while changing reached children. */
interface PageBranchEvidence {
  readonly branch: CandidateBranch;
  readonly range: GroupedCheckpointRange;
}

/**
 * Open the previous grouped range when its binding inputs still admit the same positions.
 * @param state - Current Solve's undecided inputs
 * @param previous - Installed or preceding discovery pages
 * @param row - Earlier branch at the address being reprojected
 * @param bindings - Current inputs to the eager child grouping
 * @param object - Accepted named source at this version
 * @param array - Accepted positional source at this version
 * @param project - Canonical field projector for a demanded child
 * @param lineage - Current formula supply, recursive demand and allocation evidence
 * @returns Ordered predecessor contribution range or absence if the branch needs regrouping
 */
export function readCheckpointBranch(
  state: ProjectionState,
  previous: CheckpointVersion,
  row: CheckpointRow,
  bindings: CandidateChildBindings,
  object: ModelObject | undefined,
  array: readonly ModelValue[] | undefined,
  project: typeof projectField,
  lineage?: CheckpointLineage,
): PageBranchEvidence | undefined {
  const range = row.group;
  const source = row.source;
  const { owner, layouts, shape } = bindings;
  const next = owner.source;
  const prior = range?.branch;
  const readsSplitObject = shape.isObjectBranch &&
    source?.storage === 'split' && source.value === undefined;
  if (!range || !prior || !source || row.flags & OccurrenceFlag.RequiresProjection ||
    !sameCheckpointLineage(row.lineage, lineage) ||
    owner.openingLoad || owner.composesClosure ||
    prior.shape.template !== shape.template ||
    prior.shape.isObjectBranch !== shape.isObjectBranch ||
    prior.shape.isArrayBranch !== shape.isArrayBranch ||
    prior.shape.boundLength !== shape.boundLength ||
    prior.shape.requestedLength !== shape.requestedLength ||
    (prior.shape.opening !== shape.opening &&
      !sameModelValue(prior.shape.opening, shape.opening, true)) ||
    (prior.requiredNames !== owner.requiredNames &&
      !sameModelValue(prior.requiredNames, owner.requiredNames, true)) ||
    source.slot !== next.slot || source.template !== next.template ||
    source.storage !== next.storage || source.itemMembership !== next.itemMembership ||
    !Object.is(source.value, next.value) ||
    (!readsSplitObject && !Object.is(source.object, next.object)) ||
    !Object.is(source.array, next.array) ||
    !(prior.layouts.length === layouts.length && prior.layouts.every((layout, ordinal) => {
      const current = layouts[ordinal];
      return layout.template === current.template && layout.isLive === current.isLive &&
        layout.declarations.length === current.declarations.length &&
        current.declarations.every((declaration, index) =>
          sameCandidateDeclaration(layout.declarations[index], declaration));
    })))
    return undefined;

  // Geometry can be shared even where native placement allocates fresh ranks; a row without a reading has no rank.
  const needsCurrentRank = prior.hasTransientInputs ||
    (row.reading !== undefined && !sameIdentityContainer(row.reading.rank, owner.rank));
  const prefix = state.checkpointPrefix;
  const replayState = prefix?.state ?? {
    ...state,
    candidateReach: undefined,
    decisions: new Map(state.decisions),
    computed: new Map(state.computed),
  };
  if (prefix) prefix.state = replayState;

  const readCell = (ordinal: number) =>
    ordinal < 0 || ordinal >= range.count ? undefined : previous.children.read(range.start + ordinal);
  const readRow = (ordinal: number) => {
    const cell = readCell(ordinal);
    return cell === undefined ? undefined : previous.rows.read(Math.floor(cell / 64));
  };
  const findPosition = (token: FieldPath[number]): number | undefined => {
    const slot = sourceSlot([token], shape.template, owner.source.slot);
    const address = previous.slots.get(slot);
    const priorChild = address === undefined ? undefined : previous.rows.read(address);
    const hint = priorChild?.ordinal;
    if (hint !== undefined) {
      const cell = readCell(hint);
      if (cell !== undefined) {
        const hinted = Math.floor(cell / 64);
        if (hinted === address || previous.rows.read(hinted)?.address.slot === slot) return hint;
      }
    }
    if (!priorChild && state.input.resolveSourceSlot === sourceSlot) return undefined;
    for (let ordinal = 0; ordinal < range.count; ordinal++)
      if (readRow(ordinal)?.address.path.at(-1) === token) return ordinal;
    return undefined;
  };
  // Pointer reads and register repairs reuse coordinates discovered by the edit frontier.
  const positions = new Map<FieldPath[number], number>();
  const positionOf = (token: FieldPath[number]): number | undefined => {
    let position = positions.get(token);
    if (position === undefined) {
      position = findPosition(token) ?? -1;
      positions.set(token, position);
    }
    return position === -1 ? undefined : position;
  };
  const parent = { ...owner, sources: installedRouteSources };
  let bindChildren: ReturnType<typeof prepareChildProjectionBindings> | undefined;
  const routeAt = (ordinal: number): ChildRoute | undefined => {
    const child = readRow(ordinal);
    const token = child?.address.path.at(-1);
    if (!child || token === undefined) return undefined;
    const visit = bindChildren ??= prepareChildProjectionBindings(layouts, parent, shape);
    const bindings: ChildRoute['bindings'][number][] = [];
    visit((_, binding) => bindings.push(binding), { token, ordinal });
    if (!bindings.length) throw new Error('Missing reopened child binding');
    return {
      ordinal,
      path: child.address.path,
      rank: (!needsCurrentRank && child.reading?.rank) || appendArrayEntry(owner.rank, ordinal),
      bindings,
      usesInstalledSources: true,
    };
  };
  const readField = (child: CheckpointRow, contribution: CheckpointContribution, channels: ChildFrontier) => {
    if (needsCurrentRank)
      return projectChild(replayState, contribution.route, contribution.supplied, undefined, project);
    const collected = replayState.collectedProjection;
    if (collected && replayState.input.canonicalBindings?.edits.has(child.address.slot)) {
      const current = findProjectedField(collected, contribution.pointer);
      if (current?.source.slot === child.address.slot && isRegisterIndependent(current))
        return current;
    }
    const borrowed = readCheckpointScalar(child, replayState, channels);
    if (!borrowed) {
      const container = readCheckpointContainer(child, replayState, previous, project, readCheckpointBranch);
      if (!container) return projectChild(replayState, contribution.route, contribution.supplied, undefined, project);
      const recipe = ensureProjectionRecipes(replayState.computed).get(container);
      if (recipe) {
        ensureProjectionRecipes(state.computed).set(container, recipe);
        state.candidate?.recipes.set(container, recipe);
      }
      return container;
    }
    const recipe: ProjectionRecipe = {
      get gateKeys() {
        return readProjectionGateKeys(replayState, borrowed.pointer, [borrowed.declarations]);
      },
      isStableLeaf: true,
    };
    ensureProjectionRecipes(state.computed).set(borrowed, recipe);
    state.candidate?.recipes.set(borrowed, recipe);
    return borrowed;
  };
  const memo = new Map<number, ChildContribution>();
  const read = (ordinal: number): ChildContribution | undefined => {
    const existing = memo.get(ordinal);
    if (existing) return existing;
    const cell = readCell(ordinal);
    if (cell === undefined) return undefined;
    const child = previous.rows.read(Math.floor(cell / 64));
    const token = child?.address.path.at(-1);
    if (!child || token === undefined) return undefined;
    const supplied = typeof token === 'number'
      ? array?.[token]
      : object && hasOwnProperty(object, token) ? object[token] : undefined;
    const contribution = new CheckpointContribution(ordinal, owner.pointer, token, supplied, child, cell % 64, routeAt, readField);
    memo.set(ordinal, contribution);
    return contribution;
  };
  return {
    range,
    branch: {
      ...bindings,
      contributions: new PageContributions(range.count, read, (ordinal) => (readCell(ordinal) ?? 0) % 64,
        prior.frontier, shape.isObjectBranch, positionOf),
      objectEntries: layouts.length === 1 ? layouts[0].template.childEntries :
        layouts.flatMap(({ template }) => template.childEntries),
      routeAt,
      object: readsSplitObject ? source.object : object,
      array,
      usesInstalledSources: true,
      ordinals: { get: positionOf },
    },
  };
}

/** Reuse a reached source subtree only if none of its projected bindings reads a register. */
function isRegisterIndependent(field: ProjectedField): boolean {
  return !field.equationChildren && !field.derivedChoice && !field.openingLoad &&
    !field.transition && !field.terminalSource && !field.isSuppliedByFormula &&
    field.declarations.every((declaration) => declaration.gates.length === 0) &&
    field.children.every(isRegisterIndependent);
}
