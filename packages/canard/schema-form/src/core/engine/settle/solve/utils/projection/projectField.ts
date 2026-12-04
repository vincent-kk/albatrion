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
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { readSelectedOptions } from '../selection/readSelectedOptions';
import { bindSelectedSource } from '../source/bindSelectedSource';
import { wasSupplied } from '../source/wasSupplied';
import { assembleFieldProjection } from './assembleFieldProjection';
import { interpretValue } from './interpretValue';
import { prepareFieldProjection } from './prepareFieldProjection';
import { projectValue } from './projectValue';
import type { ChildRoute } from './recipes/projectionRecipe';
import { BranchContributions } from './recipes/BranchContributions';
import { replayBranchProjection } from './recipes/replayBranchProjection';
import { indexReplayChildren } from './recipes/indexReplayChildren';
import { readProjectionGateKeys } from './projectField/readProjectionGateKeys';
import { ensureProjectionRecipes } from './recipes/ensureProjectionRecipes';
import { readProjectionStrategy } from './projectField/readProjectionStrategy';
import { readRecursiveDemand } from './readRecursiveDemand';
import { solveFieldProjection } from './solveFieldProjection';
import { bindProjectedSchema } from './utils/bindProjectedSchema';
import { groupChildProjections } from './utils/groupChildProjections';
import { hasInstalledChildren } from './utils/hasInstalledChildren';
import { readReferenceHolderPath } from './utils/readReferenceHolderPath';

/**
 * Read a field and assemble its children without modifying any store slot.
 * @param state - Store and the current occurrence decisions
 * @param initialTemplate - Blueprint occurrence to prepare when there is no solved selection
 * @param path - Current token address of the occurrence
 * @param parent - Owning source, current pointer and shape admission when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring property binding when the template has edge-specific declaration data
 * @param prepared - One solved selection for the address, including alternative routes to its children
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
): ProjectedField => {
  const {
    template,
    bound,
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
  const requiredNames =
    typeof effective.schema === 'object' && isArray(effective.schema.required)
      ? effective.schema.required
      : undefined;
  const choices = readSelectedOptions(facets);
  const derivedChoice =
    template.kind === 'virtual'
      ? undefined
      : readSelectedControl(facets, 'derived');
  const defaultRule =
    template.kind === 'virtual' ? undefined : readSelectedDefault(facets);
  const defaultTarget =
    defaultRule && declarations.find(({ role }) => role === 'declaration');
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
  const templates = layouts.map((layout) => layout.template);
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
    registers: state.computed,
  });
  const held = readHeld();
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
  // A property shape repeats when its referring holder repeats, as the model compiles a reference per holder.
  const shapeKeys = layouts.flatMap(({ entry, template }) => {
    const holder = readReferenceHolderPath(
      input.blueprint.schema,
      template,
      entry,
    );
    return holder === undefined ? [] : [holder];
  });
  const isRecursive = shapeKeys.some((key) => parent?.ancestors.has(key));
  const isDeferred =
    isRecursive &&
    !hasSuppliedShape &&
    !state.recursivePositions.has(source.slot) &&
    !(accepted !== undefined && wasSupplied(state.input.provenance, path));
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
  const ancestors = new Set(parent?.ancestors);
  for (const key of shapeKeys) ancestors.add(key);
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
  const { named, items, load }: ReturnType<typeof groupChildProjections> =
    discoverChildren
      ? groupChildProjections(
          layouts,
          {
            source,
            pointer,
            origin,
            ancestors,
            gateFrame,
            sources,
            requiredNames: isObjectBranch ? requiredNames : undefined,
            rank,
            ...(composesClosure && { composesClosure: true }),
            openingLoad: priorOpening?.load ?? parent?.openingLoad,
          },
          {
            template: isLive ? template.id : source.template,
            isObjectBranch,
            isArrayBranch,
            boundLength,
            requestedLength,
            ...(opens &&
              !isLoadScope(input.load, path) && {
                opening: { value: accepted },
              }),
          },
        )
      : { named: new Map(), items: new Map(), load: undefined };
  const routes: ChildRoute[] = [];
  for (const [childName, bindings] of named)
    routes.push({
      path: appendArrayEntry(path, childName),
      rank: appendArrayEntry(rank, routes.length),
      bindings,
    });
  for (const [position, bindings] of items)
    routes.push({
      path: appendArrayEntry(path, position),
      rank: appendArrayEntry(rank, named.size + position),
      bindings,
    });
  const childrenAtRoutes = routes.length
    ? routes.map(replayBranchProjection(state, object, array, load, projectField))
    : EMPTY_ARRAY;
  const transfersTerminal = isOpaque && (isClosing || terminalInput || hasSplitSource);
  const contributions =
    isObjectBranch || isArrayBranch || transfersTerminal || childrenAtRoutes.length || object || array
      ? BranchContributions.from(childrenAtRoutes, isObjectBranch)
      : undefined;
  const assembly = contributions && assembleFieldProjection(contributions, {
    shape: isObjectBranch
      ? {
          kind: 'object',
          input: object,
          entries: layouts.flatMap(({ template }) => template.childEntries),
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
  });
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
      childrenAtRoutes.length > 0 && {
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
    isRequired:
      template.kind !== 'virtual' &&
      name !== undefined &&
      parent?.requiredNames?.includes(name) === true,
    declarations,
    selected,
    facets,
    derivedChoice,
    defaultChoice:
      defaultRule && defaultTarget
        ? { rule: defaultRule, target: defaultTarget }
        : undefined,
    source,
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
  state.layoutShape?.record(projected);
  const { isBranchless, hasDerive } = input.blueprint.capabilities;
  if (isBranchless && !hasDerive) return projected;
  const recipes = ensureProjectionRecipes(state.computed);
  const gateKeys = () =>
    isBranchless
      ? undefined
      : readProjectionGateKeys(
          state,
          pointer,
          layouts.map(({ declarations }) => declarations),
        );
  if (
    isLive &&
    !isOpaque &&
    !isDeferred &&
    !isSuppliedByFormula &&
    !transition &&
    !opens &&
    !composesClosure &&
    (isObjectBranch || isArrayBranch) &&
    assembly && contributions
  )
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
        replayChildren: indexReplayChildren(childrenAtRoutes, recipes),
        choices,
        readHeld,
        kind: isObjectBranch ? 'object' : 'array',
        inputLength: array?.length,
        retainedCount,
        load,
      },
    });
  if (
    childrenAtRoutes.length === 0 &&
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
      projectLeaf: (current) =>
        projectField(
          current,
          initialTemplate,
          path,
          parent,
          supplied,
          entry,
          prepared,
        ),
    });
  return projected;
};
