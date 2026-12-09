import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type {
  BlueprintChildEntry,
  BlueprintNode,
} from '../../../../../blueprint';
import type { FieldPath } from '../../../../types/address';
import type { ModelValue } from '../../../../types/modelData';
import { isLoadScope } from '../../../../utils/loadProtection/isLoadScope';
import { isSuppliedDepthAdmitted } from '../../../../utils/loadProtection/suppliedRecursiveDepth';
import { isMisfitSource } from '../../../../utils/readings/isMisfitSource';
import { isPlainValueObject } from '../../../../utils/readings/isPlainValueObject';
import { appendArrayEntry } from '../../../../utils/sources/appendArrayEntry';
import { readSlotStrategy } from '../../../../utils/sources/readSlotStrategy';
import { readSplitContainerLayout } from '../../../../utils/sources/readSplitContainerLayout';
import type { ProjectedField } from '../../../types/projectedField';
import type { ProjectionParent } from '../frozenSolve/types/projectionParent';
import type { ProjectionState } from '../../../types/projectionState';
import type { FrozenLayoutShape } from './FrozenLayoutShape';
import { interpretValue } from '../frozenSolve/utils/projection/interpretValue';
import { prepareFieldProjection } from '../frozenSolve/utils/projection/prepareFieldProjection';
import { projectValue } from '../frozenSolve/utils/projection/projectValue';
import { readRecursiveDemand } from '../frozenSolve/utils/projection/readRecursiveDemand';
import { readVirtualTuples } from '../frozenSolve/utils/projection/readVirtualTuples';
import { bindProjectedSchema } from '../frozenSolve/utils/projection/utils/bindProjectedSchema';
import { groupChildProjections } from '../frozenSolve/utils/projection/utils/groupChildProjections';
import { hasInstalledChildren } from '../frozenSolve/utils/projection/utils/hasInstalledChildren';
import { readReferenceHolderPath } from '../frozenSolve/utils/projection/utils/readReferenceHolderPath';
import { readSelectedControl } from '../frozenSolve/utils/selection/readSelectedControl';
import { readSelectedDefault } from '../frozenSolve/utils/selection/readSelectedDefault';
import { readSelectedOptions } from '../frozenSolve/utils/selection/readSelectedOptions';
import { bindSelectedSource } from '../frozenSolve/utils/source/bindSelectedSource';
import { readTerminalReplacement } from '../frozenSolve/utils/source/readTerminalReplacement';
import { wasSupplied } from '../frozenSolve/utils/source/wasSupplied';
import { generalAssembleArray } from './generalAssembleArray';
import { generalAssembleObject } from './generalAssembleObject';
import { generalReadSelectedSourceValue } from './generalReadSelectedSourceValue';
import { generalSolveFieldProjection } from './generalSolveFieldProjection';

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
export const generalProjectField = (
  state: ProjectionState & { readonly frozenShape?: FrozenLayoutShape },
  initialTemplate: BlueprintNode,
  path: FieldPath,
  parent?: ProjectionParent,
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
  prepared = generalSolveFieldProjection(state, [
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
  const { source, sources, transition } = bindSelectedSource(
    input,
    bound,
    template,
    admitsField,
    parent?.sources ?? input.sources,
  );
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
  const isOpaque = strategy === 'terminal' && isLive;
  const priorOpening = input.strategyOpenings?.get(source.slot);
  const keptStrategy = readSlotStrategy(source);
  const hasSplitSource = source.storage === 'split';
  const opens =
    !priorOpening &&
    strategy === 'branch' &&
    isLive &&
    keptStrategy === 'terminal' &&
    !hasSplitSource;
  const replacement =
    isOpaque && (keptStrategy === 'branch' || hasSplitSource || priorOpening)
      ? readTerminalReplacement(input.provenance, path)
      : undefined;
  const previousTerminal =
    isOpaque && !transition && hasSplitSource
      ? input.terminalSources?.get(source.slot)
      : undefined;
  const terminalInput =
    replacement ??
    previousTerminal ??
    (isOpaque && priorOpening && hasSplitSource
      ? { value: priorOpening.source.value }
      : undefined);
  const isClosing = isOpaque && keptStrategy === 'branch' && !terminalInput;
  const composesClosure = isClosing || parent?.composesClosure === true;
  const held = terminalInput
    ? terminalInput.value
    : generalReadSelectedSourceValue(
        sourceInput,
        source,
        template,
        hasSplitLayout ? types : [],
        isLive && strategy === 'terminal' && !isClosing,
        templates,
      );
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
  const children: ProjectedField[] = [];
  for (const [childName, routes] of named) {
    const childPath = appendArrayEntry(path, childName);
    const value =
      object && hasOwnProperty(object, childName)
        ? object[childName]
        : undefined;
    const solved = generalSolveFieldProjection(
      state,
      routes.map(({ entry, parent }) =>
        prepareFieldProjection(
          state,
          entry.node,
          childPath,
          parent,
          value,
          entry,
        ),
      ),
    );
    const childParent = {
      ...routes[0].parent,
      openingLoad: load ?? routes[0].parent.openingLoad,
      rank: appendArrayEntry(rank, children.length),
    };
    children.push(
      generalProjectField(
        state,
        solved.template,
        childPath,
        childParent,
        value,
        solved.entry,
        solved,
      ),
    );
  }
  for (const [position, routes] of items) {
    const value = array?.[position];
    const itemPath = appendArrayEntry(path, position);
    const solved = generalSolveFieldProjection(
      state,
      routes.map(({ entry, parent }) =>
        prepareFieldProjection(
          state,
          entry.node,
          itemPath,
          parent,
          value,
          entry,
        ),
      ),
    );
    const itemParent = {
      ...routes[0].parent,
      openingLoad: load ?? routes[0].parent.openingLoad,
      rank: appendArrayEntry(rank, named.size + position),
    };
    children.push(
      generalProjectField(
        state,
        solved.template,
        itemPath,
        itemParent,
        value,
        solved.entry,
        solved,
      ),
    );
  }
  const branchValue = isObjectBranch
    ? generalAssembleObject(
        layouts.flatMap(({ template }) => template.childEntries),
        children,
        choices.propertyOrder,
        object,
        composesClosure,
      )
    : isArrayBranch
      ? generalAssembleArray(array, children, composesClosure, retainedCount)
      : accepted;
  const terminalSource =
    isOpaque && (isClosing || terminalInput || hasSplitSource)
      ? { value: isClosing ? branchValue : raw }
      : undefined;
  const value = terminalSource
    ? interpretValue(terminalSource.value, types)
    : branchValue;
  const output = isLive
    ? projectValue(value, choices, path.length === 0)
    : undefined;
  const arrayTemplate = layouts.find(
    ({ isLive, template }) =>
      isLive &&
      (template.item !== undefined || template.prefixItems !== undefined),
  )?.template.id;
  const projected = bindProjectedSchema({
    pointer,
    template,
    inactiveKind: layouts[0].template.kind,
    ...(isLive && prepared.isLive
      ? { isLive: true, strategy: prepared.strategy }
      : { isLive: false }),
    ...((hasLatentBranch || isClosing) &&
      children.length > 0 && {
        equationChildren: children,
      }),
    ...(isClosing && { isClosing: true }),
    ...(terminalSource && { terminalSource }),
    ...(opens && {
      opening: { source, load: load ?? { scopes: [], anchors: [] } },
    }),
    ...(parent?.openingLoad && { openingLoad: parent.openingLoad }),
    ...(composesClosure && { closureValue: value }),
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
    ...(input.load &&
      !isOpaque &&
      input.blueprint.capabilities.hasDerive &&
      children.length && {
        loadChildren: new Map(
          children.flatMap((child) => {
            const token = child.source.path.at(-1);
            return token === undefined || child.template.kind === 'virtual'
              ? []
              : [[token, child] as const];
          }),
        ),
      }),
    children: isOpaque
      ? EMPTY_ARRAY
      : isObjectBranch
        ? readVirtualTuples(children)
        : children,
    value,
    output,
  });
  state.frozenShape?.record(projected);
  return projected;
};
