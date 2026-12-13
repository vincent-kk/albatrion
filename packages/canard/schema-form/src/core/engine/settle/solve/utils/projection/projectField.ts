import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { isSuppliedDepthAdmitted } from '../../../utils/loadProtection/suppliedRecursiveDepth';
import { isMisfitSource } from '../../../utils/readings/isMisfitSource';
import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';
import { appendArrayEntry } from '../../../utils/sources/appendArrayEntry';
import { readSlotStrategy } from '../../../utils/sources/readSlotStrategy';
import { readSplitContainerLayout } from '../../../utils/sources/readSplitContainerLayout';
import type {
  ProjectedField,
  UnboundProjectedField,
} from '../../types/projectedField';
import type { ProjectionParent } from '../../types/projectionParent';
import type { ProjectionState } from '../../types/projectionState';
import { bindSelectedSource } from '../source/bindSelectedSource';
import { wasSupplied } from '../source/wasSupplied';
import type { CandidateReach } from './candidate/rows/CandidateProjection';
import type { CandidateChildBindings } from './candidate/children/candidateBranch';
import { readDeclarationBinding } from '../selection/declarationBinding';
import { replayCandidateChildren } from './candidate/children/replayCandidateChildren';
import { readCheckpointBranch } from './candidate/children/readCheckpointBranch';
import { readCheckpointRoutes } from './candidate/children/readCheckpointRoutes';
import { ChildFrontier } from './discovery/childFrontier';
import { assembleFieldProjection } from './assembleFieldProjection';
import { interpretValue } from './interpretValue';
import { prepareFieldProjection } from './prepareFieldProjection';
import { projectValue } from './projectValue';
import type { ChildContribution, ChildRoute } from './recipes/projectionRecipe';
import { BranchContributions } from './recipes/BranchContributions';
import { installedRouteSources } from './recipes/installedRouteSources';
import { indexReplayChildren } from './recipes/indexReplayChildren';
import { patchReplayChildren } from './recipes/patchReplayChildren';
import { isRequiredChild } from './projectField/isRequiredChild';
import { readRequiredNames } from './utils/readRequiredNames';
import { readProjectionGateKeys } from './projectField/readProjectionGateKeys';
import { childTraces } from './projectField/childTraces';
import { traceChildReads } from './projectField/traceChildReads';
import { sameBranchProof } from './projectField/sameBranchProof';
import { keepEqualResult } from '../../../../utils/trace/keepEqualResult';
import { ensureProjectionRecipes } from './recipes/ensureProjectionRecipes';
import { readProjectionStrategy } from './projectField/readProjectionStrategy';
import { readRecursiveDemand } from './readRecursiveDemand';
import { solveFieldProjection } from './solveFieldProjection';
import { bindProjectedSchema } from './utils/bindProjectedSchema';
import { groupChildProjections } from './utils/groupChildProjections';
import { hasInstalledChildren } from './utils/hasInstalledChildren';
import { projectChild } from './utils/projectChild';
import { readChildSuppliedValue } from './utils/readChildSuppliedValue';

/** A group without equation repair has no positions to renew. */
const EMPTY_REPLAY_POSITIONS: ReadonlySet<number> = new Set();

/** Root geometry has no referring ancestors. */
const EMPTY_ANCESTORS: ReadonlySet<string> = new Set();

/** An invalidated grouping renews each of its descendant binding positions. */
const ALL_CHILDREN: CandidateReach = { all: true };

/** The exact checkpoint edge being projected, carrying its own typed frontier. */
interface ProjectionPosition {
  /** Position in the enclosing contribution range. */
  readonly ordinal: number | undefined;
  /** Binding edits below this position. */
  readonly reach: CandidateReach | undefined;
}

/**
 * Read a field and assemble its children without modifying any store slot.
 * @param state - Store and the current occurrence decisions
 * @param initialTemplate - Blueprint occurrence to prepare when there is no solved selection
 * @param path - Current token address of the occurrence
 * @param parent - Owning source, current pointer and shape admission when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring property binding when the template has edge-specific declaration data
 * @param prepared - One solved selection for the address, including alternative routes to its children
 * @param position - Child ordinal and its own typed reach, absent at the root
 * @returns The field's local and published readings
 */
export const projectField = (
  state: ProjectionState,
  initialTemplate: BlueprintNode,
  path: FieldPath,
  parent?: ProjectionParent,
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
  prepared = solveFieldProjection(state, [
    prepareFieldProjection(
      state,
      initialTemplate,
      path,
      parent,
      supplied,
      entry,
    ),
  ]),
  position?: ProjectionPosition,
): ProjectedField => {
  const {
    template,
    bound,
    installedSource,
    isSourceReused,
    name,
    pointer,
    gateFrame,
    declarations,
    selected,
    facets,
    effective,
    isLive: admitsField,
    types,
    layouts,
    strategy,
    choices,
    derivedChoice,
    defaultRule,
    defaultTarget,
    templates,
    shapeKeys,
  } = prepared;
  const { input } = state;
  const layoutSources = parent?.sources ?? input.sources;
  const { source, sources, transition } =
    isSourceReused && admitsField && bound.nodeType === template.kind
      ? { source: bound, sources: layoutSources }
      : bindSelectedSource(input, bound, template, admitsField, layoutSources);
  const isLive =
    admitsField && !(transition && state.exhaustedGateTargets?.has(pointer));
  const sourceInput = sources === input.sources ? input : { ...input, sources };
  const usesInstalledSources = sources === input.sources;
  const alternateSources = usesInstalledSources ? undefined : sources;
  const computed = state.computed.get(source.slot);
  const applied =
    isLive &&
    computed?.strategy === strategy &&
    computed?.key.declaration === derivedChoice?.schemaPath
      ? computed
      : undefined;
  const origin = applied
    ? applied.isFormula
      ? {
          pointer,
          declaration: applied.key.declaration,
          order: derivedChoice?.declaration.order,
        }
      : undefined
    : parent?.origin;
  const hasSplitLayout =
    readSplitContainerLayout(template, path, parent?.host, templates) !==
    undefined;
  const {
    isOpaque,
    isClosing,
    composesClosure,
    hasSplitSource,
    opens,
    priorOpening,
    terminalInput,
    readHeld,
  } = readProjectionStrategy({
    input: sourceInput,
    source,
    path,
    types: hasSplitLayout ? types : EMPTY_ARRAY,
    templates,
    strategy,
    isLive,
    transition,
    composesParentClosure: parent?.composesClosure === true,
    alternateSources,
  });
  const held = readHeld(state);
  const isSuppliedByFormula =
    applied !== undefined || parent?.origin !== undefined;
  const raw =
    template.kind === 'virtual'
      ? undefined
      : applied
        ? applied.value
        : parent?.origin
          ? supplied
          : held;
  const accepted = interpretValue(raw, types);
  const object = isPlainValueObject(accepted) ? accepted : undefined;
  const array = isArray(accepted) ? accepted : undefined;
  const retainedCount =
    !isSuppliedByFormula &&
    (array !== undefined ||
      (raw === undefined && source.rawContainer === undefined))
      ? (source.retainedItemCount ?? 0)
      : 0;
  const installedLength =
    source.array?.length ?? (isArray(source.value) ? source.value.length : 0);
  const boundLength = Math.max(
    installedLength,
    retainedCount,
    state.arrayPositions.get(source.slot) ?? 0,
  );
  const requestedLength = Math.max(array?.length ?? 0, retainedCount);
  const hasBranch = isLive
    ? strategy === 'branch' || isClosing
    : readSlotStrategy(source, undefined, templates) !== 'terminal';
  const isObjectBranch =
    hasBranch &&
    types.includes('object') &&
    (accepted === undefined || object !== undefined);
  const isArrayBranch =
    hasBranch &&
    types.includes('array') &&
    !isObjectBranch &&
    (accepted === undefined || array !== undefined);
  const suppliedValue = parent?.origin
    ? sources.get(source.slot)
      ? held
      : undefined
    : held;
  const hasSuppliedShape =
    (types.includes('object') && isPlainValueObject(suppliedValue)) ||
    (types.includes('array') && isArray(suppliedValue));
  const isRecursive = shapeKeys.some((key) => parent?.ancestors.has(key));
  const isProvidedRecursivePlace =
    isRecursive && accepted !== undefined && wasSupplied(state.input.provenance, path);
  const isDeferred =
    isRecursive &&
    !hasSuppliedShape &&
    !state.recursivePositions.has(source.slot) &&
    !isProvidedRecursivePlace;
  const demand =
    isDeferred && isLive && (isObjectBranch || isArrayBranch)
      ? readRecursiveDemand(source, selected, origin, parent?.declarations)
      : undefined;
  const canReuseChildren =
    demand !== undefined &&
    hasInstalledChildren(
      sourceInput,
      template,
      source,
      isObjectBranch ? 'object' : 'array',
      boundLength,
    );
  const rank = parent?.rank ?? EMPTY_ARRAY;
  const hasLatentBranch =
    isOpaque &&
    state.isCollectingEquations &&
    layouts.some(
      ({ template }) => template.strategyCapability.kind !== 'terminal',
    );
  const discoverChildren =
    (hasBranch || hasLatentBranch) &&
    template.kind !== 'virtual' &&
    (!isDeferred || canReuseChildren) &&
    isSuppliedDepthAdmitted(path.length + 1);
  const candidate = state.candidate;
  const checkpointPosition = state.checkpoint?.reserve(source.slot);
  const parentAncestors = parent?.ancestors ?? EMPTY_ANCESTORS;
  const ancestors = discoverChildren
    ? shapeKeys.some((key) => !parentAncestors.has(key))
      ? new Set([...parentAncestors, ...shapeKeys])
      : parentAncestors
    : undefined;
  const childBindings: CandidateChildBindings | undefined = ancestors ? {
    layouts,
    owner: {
      source,
      pointer,
      origin,
      ancestors,
      gateFrame,
      requiredNames: readRequiredNames(effective, isObjectBranch),
      rank,
      ...(composesClosure && { composesClosure: true }),
      openingLoad: priorOpening?.load ?? parent?.openingLoad,
    },
    shape: {
      template: isLive ? template.id : source.template,
      isObjectBranch,
      isArrayBranch,
      boundLength,
      requestedLength,
      ...(opens && !isLoadScope(input.load, path) && {
        opening: { value: accepted },
      }),
    },
  } : undefined;
  const reach = position ? position.reach : state.candidateReach;
  const previousPages = state.projectionPages ?? state.checkpoint?.predecessor;
  const previousAddress = state.projectionPages?.slots.get(source.slot);
  const previousRow = checkpointPosition?.predecessor ??
    (previousAddress === undefined ? undefined : previousPages?.rows.read(previousAddress));
  const pageBranch = !reach?.all && previousPages && previousRow && childBindings
    ? readCheckpointBranch(state, previousPages, previousRow, previousRow.group?.branch, childBindings, object, array, projectField)
    : undefined;
  const predecessorBranch = pageBranch?.branch;
  const reused = childBindings && predecessorBranch
    ? replayCandidateChildren(state, predecessorBranch, childBindings, object, array, sources, projectField, reach)
    : undefined;
  const replayedPages = reused && pageBranch ? {
    range: pageBranch.range,
    changed: reused.changed,
    contributions: reused.branch.contributions,
  } : undefined;
  const grouped = childBindings && !reused
    ? groupChildProjections(
        layouts,
        { ...childBindings.owner, sources: usesInstalledSources ? installedRouteSources : sources },
        childBindings.shape,
      )
    : undefined;
  const load = reused?.branch.load ?? grouped?.load;
  const routes: ChildRoute[] = [];
  if (grouped) {
    for (const [childName, bindings] of grouped.named)
      routes.push({
        ordinal: routes.length,
        path: appendArrayEntry(path, childName),
        rank: appendArrayEntry(rank, routes.length),
        bindings,
        ...(sources === input.sources && { usesInstalledSources: true }),
      });
    for (const [position, bindings] of grouped.items)
      routes.push({
        ordinal: routes.length,
        path: appendArrayEntry(path, position),
        rank: appendArrayEntry(rank, grouped.named.size + position),
        bindings,
        ...(sources === input.sources && { usesInstalledSources: true }),
      });
  }
  const placed = routes.length && (!isOpaque || hasLatentBranch || isClosing)
    ? state.checkpoint?.openChildRange(routes.length, isOpaque
        ? checkpointPosition?.predecessor?.equationChildren
        : checkpointPosition?.predecessor?.publicChildren)
    : undefined;
  let childrenAtRoutes: readonly ChildContribution[] = EMPTY_ARRAY;
  if (routes.length) {
    const children: ChildContribution[] = [];
    for (let ordinal = 0; ordinal < routes.length; ordinal++) {
      const route = routes[ordinal];
      const childInput = readChildSuppliedValue(route.path.at(-1), object, array);
      const field = projectChild(state, route, childInput, load, projectField, candidate ? ALL_CHILDREN : undefined);
      children.push({ route, supplied: childInput, field });
      if (placed) state.checkpoint?.recordChild(placed.start + ordinal, field, isObjectBranch);
    }
    childrenAtRoutes = children;
  }
  const transfersTerminal = isOpaque && (isClosing || terminalInput || hasSplitSource);
  const contributions = reused?.branch.contributions ??
    (isObjectBranch || isArrayBranch || transfersTerminal || childrenAtRoutes.length || object || array
      ? BranchContributions.from(childrenAtRoutes, isObjectBranch)
      : undefined);
  const childCount = contributions?.length ?? 0;
  const recipes = candidate?.recipes ?? ensureProjectionRecipes(state.computed);
  const objectEntries = isObjectBranch
    ? reused?.branch.objectEntries ?? layouts.flatMap(({ template }) => template.childEntries)
    : EMPTY_ARRAY;
  const pageRoutes = replayedPages && reused ? readCheckpointRoutes(reused.branch, choices.propertyOrder) : undefined;
  const assemblySettings: Parameters<typeof assembleFieldProjection>[1] = {
    objectRoutes: pageRoutes?.objectRoutes,
    arrayRoutes: pageRoutes?.arrayRoutes,
    shape: isObjectBranch
      ? {
          kind: 'object',
          input: object,
          entries: objectEntries,
        }
      : isArrayBranch
        ? { kind: 'array', input: array, retainedCount }
        : { kind: 'value', value: accepted },
    choices,
    isLive,
    pointer,
    isOpaque,
    indexesLoadChildren:
      input.load !== undefined &&
      !isOpaque &&
      input.blueprint.capabilities.hasDerive,
    composesClosure,
    ...(transfersTerminal && {
      terminal: { kind: isClosing ? 'closing' : 'retained', raw, types },
    }),
  };
  const assembly = contributions && assembleFieldProjection(contributions, assemblySettings);
  const terminalSource = assembly?.terminalSource;
  const arrayTemplate = layouts.find(
    ({ isLive, template }) =>
      isLive &&
      (template.item !== undefined || template.prefixItems !== undefined),
  )?.template.id;
  const facts: UnboundProjectedField = {
    pointer,
    template,
    inactiveKind: layouts[0].template.kind,
    ...(isLive && prepared.isLive
      ? { isLive: true, strategy: prepared.strategy }
      : { isLive: false }),
    ...(assembly && (hasLatentBranch || isClosing) &&
      childCount > 0 && {
        equationChildren: assembly.children,
      }),
    ...(isClosing && { isClosing: true }),
    ...(terminalSource && { terminalSource }),
    ...(opens && {
      opening: { source, load: load ?? { scopes: [], anchors: [] } },
    }),
    ...(parent?.openingLoad && { openingLoad: parent.openingLoad }),
    ...(composesClosure && { closureValue: assembly ? assembly.value : accepted }),
    hasChildLayout: hasBranch && !isOpaque,
    canEditArray:
      types.includes('array') &&
      ((hasBranch && !isOpaque) || !types.includes('object')),
    arrayTemplate,
    origin,
    transition,
    recursion: canReuseChildren ? undefined : demand,
    array:
      isLive && isArrayBranch
        ? {
            boundLength,
            requestedLength,
            origin,
            hasRepeatedItems: layouts.some(
              (layout) => layout.isLive && layout.template.item !== undefined,
            ),
          }
        : undefined,
    isDormantLayout: layouts.every((layout) => layout.isDormantLayout),
    rank,
    isRequired: isRequiredChild(template, name, parent?.requiredNames),
    declarations,
    selected,
    facets,
    derivedChoice,
    defaultChoice:
      defaultRule && defaultTarget
        ? { rule: defaultRule, target: defaultTarget }
        : undefined,
    source,
    ...(alternateSources && { candidateSources: alternateSources }),
    types,
    hasTypeConflict: prepared.hasTypeConflict,
    effective,
    ...(prepared.entry && { entry: prepared.entry }),
    raw: terminalSource ? terminalSource.value : raw,
    isSuppliedByFormula,
    hasSplitLayout,
    isMisfit:
      isLive &&
      template.kind !== 'virtual' &&
      isMisfitSource(
        path,
        types,
        source,
        terminalSource ?? (isSuppliedByFormula ? { value: raw } : undefined),
      ),
    held: terminalSource ? terminalSource.value : held,
    schemaPath: template.schemaPath,
    ...(assembly?.loadChildren && { loadChildren: assembly.loadChildren }),
    children: EMPTY_ARRAY,
    value: assembly ? undefined : accepted,
    output: !assembly && isLive ? projectValue(accepted, choices, pointer === '') : undefined,
  };
  const projected = bindProjectedSchema(facts, assembly);
  if (state.isCollectingEquations && input.canonicalBindings)
    childTraces.set(projected, traceChildReads(state, parent, {
      template,
      name,
      shapeKeys,
      slot: source.slot,
      pointer,
      readsExhausted: !!transition,
      readsCollecting: isOpaque &&
        layouts.some(({ template }) => template.strategyCapability.kind !== 'terminal'),
      gateKeys: readProjectionGateKeys(state, pointer, layouts.map(({ declarations }) => declarations)),
    }));
  state.journal?.computed.add(pointer);
  const { isBranchless, hasDerive } = input.blueprint.capabilities;
  const canRepair = (hasDerive || !isBranchless) && isLive && !isOpaque && !isDeferred &&
    !isSuppliedByFormula && !transition && !opens && !composesClosure &&
    (isObjectBranch || isArrayBranch);
  const replayChildren = canRepair && contributions
    ? reused && pageBranch
      ? patchReplayChildren(pageBranch.range.branch.replayChildren, contributions, reused.changed, recipes)
      : indexReplayChildren(childrenAtRoutes, recipes)
    : EMPTY_REPLAY_POSITIONS;
  const hasLatent = !!facts.equationChildren;
  const priorProof = replayedPages?.range.branch;
  const frontier = contributions
    ? (contributions.has(ChildFrontier.Array) ? ChildFrontier.Array : 0) |
      (contributions.has(ChildFrontier.Recursive) ? ChildFrontier.Recursive : 0) |
      (contributions.has(ChildFrontier.Trimmed) ? ChildFrontier.Trimmed : 0) |
      (contributions.has(ChildFrontier.Default) ? ChildFrontier.Default : 0) |
      (contributions.has(ChildFrontier.Loaded) ? ChildFrontier.Loaded : 0) |
      (contributions.has(ChildFrontier.VirtualTuple) ? ChildFrontier.VirtualTuple : 0)
    : 0;
  const hasTransientInputs = !usesInstalledSources || isSuppliedByFormula || !!transition ||
    !!priorOpening || !!terminalInput || !!parent?.openingLoad || isClosing ||
    composesClosure || isProvidedRecursivePlace;
  const branchProof = checkpointPosition && childBindings && childCount
    ? keepEqualResult(priorProof, {
        layouts: layouts.map(({ template, isLive, declarations }) =>
          ({ template, isLive, declarations: declarations.map(readDeclarationBinding) })),
        shape: childBindings.shape,
        requiredNames: childBindings.owner.requiredNames,
        ancestors: childBindings.owner.ancestors,
        replayChildren,
        frontier,
        hasTransientInputs,
      }, (kept, computed) => sameBranchProof(kept, computed, layouts))
    : undefined;
  if (checkpointPosition)
    state.checkpoint?.record(projected, installedSource, {
      placed,
      children: placed ? undefined : childrenAtRoutes,
      isOpaque,
      hasLatent,
      position: checkpointPosition,
      branch: branchProof,
      replayed: replayedPages,
      ordinal: position?.ordinal ?? -1,
    });
  if (previousPages && checkpointPosition && state.checkpoint &&
    !state.checkpoint.hasSameGeometry(projected, checkpointPosition, replayedPages !== undefined))
    candidate?.markGeometryEdit();
  if (isBranchless && !hasDerive) return projected;
  const gateKeys = () =>
    isBranchless
      ? undefined
      : readProjectionGateKeys(
          state,
          pointer,
          layouts.map(({ declarations }) => declarations),
        );
  if (canRepair && assembly && contributions)
    recipes.set(projected, {
      gateKeys: gateKeys(),
      branch: {
        facts,
        contributions,
        entries: assembly.entries,
        objectRoutes: assembly.object?.routes,
        arrayRoutes: assembly.arrayRoutes,
        loadRoutes: assembly.loadRoutes,
        objectInput: object,
        replayChildren,
        choices,
        readHeld,
        kind: isObjectBranch ? 'object' : 'array',
        inputLength: array?.length,
        retainedCount,
        load,
      },
    });
  if (
    childCount === 0 &&
    !hasLatentBranch &&
    !isObjectBranch &&
    !isArrayBranch &&
    !opens &&
    !terminalSource &&
    !transition &&
    (held === null || (typeof held !== 'object' && typeof held !== 'function')) &&
    (raw === null || (typeof raw !== 'object' && typeof raw !== 'function'))
  )
    recipes.set(projected, {
      gateKeys: gateKeys(),
      isStableLeaf: true,
    });
  return projected;
};
