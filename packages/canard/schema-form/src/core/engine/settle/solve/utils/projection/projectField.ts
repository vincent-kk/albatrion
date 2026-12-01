import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { readMixedContainerLayouts } from '../../../utils/sources/readMixedContainerLayouts';
import { readSplitContainerLayout } from '../../../utils/sources/readSplitContainerLayout';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionParent } from '../../types/projectionParent';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedDefault } from '../selection/readSelectedDefault';
import { readSelectedOptions } from '../selection/readSelectedOptions';
import { readFoldLayoutValue } from '../source/readFoldLayoutValue';
import { readFoldProjection } from '../source/readFoldProjection';
import { readSelectedSourceValue } from '../source/readSelectedSourceValue';
import { wasSupplied } from '../source/wasSupplied';
import { assembleArray } from './assembleArray';
import { assembleObject } from './assembleObject';
import { interpretFieldSource } from './interpretFieldSource';
import { prepareFieldProjection } from './prepareFieldProjection';
import { projectValue } from './projectValue';
import { readRecursiveDemand } from './readRecursiveDemand';
import { readVirtualTuples } from './readVirtualTuples';
import { solveFieldProjection } from './solveFieldProjection';
import { bindProjectedSchema } from './utils/bindProjectedSchema';
import { groupChildProjections } from './utils/groupChildProjections';
import { hasInstalledChildren } from './utils/hasInstalledChildren';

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
    name,
    pointer,
    gateFrame,
    declarations,
    selected,
    facets,
    effective,
    isLive,
    types,
    layouts,
  } = prepared;
  const pendingInput = parent?.fold?.pendingInput;
  const source =
    isLive &&
    !pendingInput?.isCurrentItemFold &&
    pendingInput?.instance !== undefined &&
    bound.instance === undefined
      ? { ...bound, instance: pendingInput.instance }
      : bound;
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
    isLive && computed?.key.declaration === derivedChoice?.schemaPath
      ? computed
      : undefined;
  const origin = applied
    ? applied.isFormula
      ? { pointer, declaration: applied.key.declaration }
      : undefined
    : parent?.origin;
  const templates = layouts.map((layout) => layout.template);
  const hasMixedFoldLayout =
    parent?.fold !== undefined &&
    readMixedContainerLayouts(templates) !== undefined;
  const hasSplitLayout =
    hasMixedFoldLayout ||
    readSplitContainerLayout(template, path, parent?.host, templates) !==
      undefined;
  const held = parent?.fold
    ? hasMixedFoldLayout
      ? readFoldLayoutValue(parent.fold.value, types)
      : parent.fold.value
    : readSelectedSourceValue(
        state.input,
        source,
        template,
        hasSplitLayout ? types : [],
        isLive && template.strategy === 'terminal',
        templates,
      );
  const raw =
    template.kind === 'virtual'
      ? undefined
      : applied
        ? applied.value
        : parent?.origin || parent?.usesFoldInput
          ? supplied
          : held;
  const usesFoldInput =
    parent?.usesFoldInput === true ||
    (parent?.fold?.slot !== undefined && parent.fold.slot !== source.slot) ||
    (pendingInput !== undefined && pendingInput.slot !== source.slot);
  const object = isPlainObject<ModelObject>(raw) ? raw : undefined;
  const array = isArray(raw) ? raw : undefined;
  const installedLength =
    source.array?.length ?? (isArray(source.value) ? source.value.length : 0);
  const boundLength = Math.max(
    installedLength,
    state.arrayPositions.get(source.slot) ?? 0,
  );
  const requestedLength = array?.length ?? 0;
  const hasBranch = isLive
    ? template.strategy === 'branch'
    : layouts.some(({ template }) => template.strategy === 'branch');
  const isObjectBranch =
    hasBranch &&
    types.includes('object') &&
    (raw === undefined || object !== undefined);
  const isArrayBranch =
    hasBranch &&
    types.includes('array') &&
    !isObjectBranch &&
    (raw === undefined || array !== undefined);
  const suppliedValue = parent?.origin
    ? state.input.sources.get(source.slot)
      ? held
      : undefined
    : held;
  const hasSuppliedShape =
    suppliedValue !== null && typeof suppliedValue === 'object';
  // A property shape repeats when its referring holder repeats, as the model compiles a reference per holder.
  const shapeKeys = layouts.map(
    ({ entry, template }) =>
      entry?.declarations[0]?.schemaPath ?? template.schemaPath,
  );
  const isRecursive = shapeKeys.some((key) => parent?.ancestors.has(key));
  const isDeferred =
    isRecursive &&
    !hasSuppliedShape &&
    !state.recursivePositions.has(source.slot) &&
    !wasSupplied(state.input.provenance, path);
  const demand =
    isDeferred && isLive && (isObjectBranch || isArrayBranch)
      ? readRecursiveDemand(source, selected, origin)
      : undefined;
  const canReuseChildren =
    demand !== undefined &&
    hasInstalledChildren(
      state.input,
      template,
      source,
      isObjectBranch ? 'object' : 'array',
      boundLength,
    );
  const ancestors = new Set(parent?.ancestors);
  for (const key of shapeKeys) ancestors.add(key);
  const rank = parent?.rank ?? EMPTY_ARRAY;
  const discoverChildren =
    layouts.some(({ template }) => template.strategy === 'branch') &&
    template.kind !== 'virtual' &&
    (!isDeferred || canReuseChildren) &&
    (state.input.suppliedDepthLimit === undefined ||
      path.length < state.input.suppliedDepthLimit);
  const { named, items }: ReturnType<typeof groupChildProjections> =
    discoverChildren
      ? groupChildProjections(
          layouts,
          {
            source,
            pointer,
            origin,
            ancestors,
            gateFrame,
            usesFoldInput,
            requiredNames: isObjectBranch ? requiredNames : undefined,
            rank,
          },
          {
            template: !isLive && parent?.fold ? source.template : template.id,
            isObjectBranch,
            isArrayBranch,
            boundLength,
            requestedLength,
          },
        )
      : { named: new Map(), items: new Map() };
  const children: ProjectedField[] = [];
  for (const [childName, routes] of named) {
    const childPath = [...path, childName];
    const value =
      object && hasOwnProperty(object, childName)
        ? object[childName]
        : undefined;
    const solved = solveFieldProjection(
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
      rank: [...rank, children.length],
    };
    children.push(
      projectField(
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
    const distinct = new Map<number, BlueprintChildEntry>();
    for (const { entry } of routes)
      if (!distinct.has(entry.node.id)) distinct.set(entry.node.id, entry);
    const fold = origin
      ? undefined
      : readFoldProjection(
          state,
          source,
          position,
          [...distinct.values()],
          value,
        );
    const itemPath = [...path, position];
    const input = fold ? fold.value : value;
    const solved = solveFieldProjection(
      state,
      routes.map(({ entry, parent }) =>
        prepareFieldProjection(
          state,
          entry.node,
          itemPath,
          parent,
          input,
          entry,
        ),
      ),
      fold,
    );
    const itemParent = {
      ...routes[0].parent,
      fold,
      rank: [...rank, named.size + position],
    };
    children.push(
      projectField(
        state,
        solved.template,
        itemPath,
        itemParent,
        input,
        solved.entry,
        solved,
      ),
    );
  }
  const value = isObjectBranch
    ? assembleObject(
        layouts.flatMap(({ template }) => template.childEntries),
        children,
        choices.propertyOrder,
        object,
      )
    : isArrayBranch
      ? assembleArray(array, children)
      : interpretFieldSource(raw, types, path);
  const output = isLive
    ? projectValue(value, choices, path.length === 0)
    : undefined;
  const arrayTemplate = layouts.find(
    ({ isLive, template }) =>
      isLive &&
      (template.item !== undefined || template.prefixItems !== undefined),
  )?.template.id;
  return bindProjectedSchema({
    pointer,
    template,
    inactiveKind: layouts[0].template.kind,
    hasChildLayout: hasBranch,
    canEditArray:
      types.includes('array') && (hasBranch || !types.includes('object')),
    arrayTemplate,
    origin,
    fold: prepared.bindsFold === false ? undefined : parent?.fold,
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
    isLive,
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
    raw,
    readsInstalledObject: raw === held && !parent?.fold && isPlainObject(raw),
    hasSplitLayout,
    held,
    schemaPath: template.schemaPath,
    children: isObjectBranch ? readVirtualTuples(children) : children,
    value,
    output,
  });
};
