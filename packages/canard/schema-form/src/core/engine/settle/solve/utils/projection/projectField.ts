import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import { readSplitContainerLayout } from '../../../utils/sources/readSplitContainerLayout';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionParent } from '../../types/projectionParent';
import type { ProjectionState } from '../../types/projectionState';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedOptions } from '../selection/readSelectedOptions';
import { readFoldProjection } from '../source/readFoldProjection';
import { readSelectedSourceValue } from '../source/readSelectedSourceValue';
import { wasSupplied } from '../source/wasSupplied';
import { assembleArray } from './assembleArray';
import { assembleObject } from './assembleObject';
import { interpretFieldSource } from './interpretFieldSource';
import { prepareFieldProjection } from './prepareFieldProjection';
import { projectValue } from './projectValue';
import { readArrayBindings } from './readArrayBindings';
import { readRecursiveDemand } from './readRecursiveDemand';
import { readVirtualTuples } from './readVirtualTuples';
import { solvePositionField } from './solvePositionField';
import { bindProjectedSchema } from './utils/bindProjectedSchema';
import { hasInstalledChildren } from './utils/hasInstalledChildren';

/**
 * Read a field and assemble its children without modifying any store slot.
 * @param state - Store and the current occurrence decisions
 * @param template - Blueprint occurrence to read
 * @param path - Current token address of the occurrence
 * @param parent - Owning source, current pointer and shape admission when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring property binding when the template has edge-specific declaration data
 * @param prepared - Bound selection; for an array position with several item folds, the position's
 *   one solved selection on the fold chosen to store its source
 * @returns The field's local and published readings
 */
export const projectField = (
  state: ProjectionState,
  template: BlueprintNode,
  path: FieldPath,
  parent?: ProjectionParent,
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
  prepared: ReturnType<typeof prepareFieldProjection> & {
    readonly bindsFold?: boolean;
    readonly hasCombinedTypes?: boolean;
  } = prepareFieldProjection(state, template, path, parent, supplied, entry),
): ProjectedField => {
  const {
    bound,
    name,
    pointer,
    gateFrame,
    declarations,
    selected,
    effective,
    isLive,
    types,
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
  const choices = readSelectedOptions(selected);
  const computed = state.computed.get(source.slot);
  const applied =
    isLive &&
    computed?.key.declaration ===
      readSelectedControl(selected, 'derived')?.schemaPath
      ? computed
      : undefined;
  const origin = applied
    ? applied.isFormula
      ? { pointer, declaration: applied.key.declaration }
      : undefined
    : parent?.origin;
  const hasSplitLayout =
    readSplitContainerLayout(template, path, parent?.host) !== undefined;
  const held = parent?.fold
    ? parent.fold.value
    : readSelectedSourceValue(
        state.input,
        source,
        template,
        hasSplitLayout ? types : [],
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
  const isObjectBranch =
    template.strategy === 'branch' &&
    types.includes('object') &&
    (raw === undefined || object !== undefined);
  const isArrayBranch =
    template.strategy === 'branch' &&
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
  const shapeKey = entry?.declarations[0]?.schemaPath ?? template.schemaPath;
  const isRecursive = parent?.ancestors.has(shapeKey) === true;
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
  const ancestors = new Set(parent?.ancestors).add(shapeKey);
  const rank = parent?.rank ?? EMPTY_ARRAY;
  const discoverChildren =
    template.strategy === 'branch' &&
    template.kind !== 'virtual' &&
    (!isDeferred || canReuseChildren) &&
    (state.input.suppliedDepthLimit === undefined ||
      path.length < state.input.suppliedDepthLimit);
  if (discoverChildren) template.materializeChildren?.();
  const groups = discoverChildren
    ? template.childEntries.filter(({ node }) => node.kind === 'virtual')
    : EMPTY_ARRAY;
  const children: ProjectedField[] = discoverChildren
    ? template.childEntries.map((child, index) =>
        projectField(
          state,
          child.node,
          [...path, child.name],
          {
            source,
            pointer,
            isLive: isLive && isObjectBranch,
            origin,
            ancestors,
            declarations,
            gateFrame,
            usesFoldInput,
            requiredNames: isObjectBranch ? requiredNames : undefined,
            rank: [...rank, index],
            host: template,
            groups,
          },
          object && hasOwnProperty(object, child.name)
            ? object[child.name]
            : undefined,
          child,
        ),
      )
    : [];
  if (discoverChildren) {
    const admitted = Math.max(
      requestedLength,
      template.prefixItems?.length ?? 0,
    );
    for (const { entries, position } of readArrayBindings(
      template,
      boundLength,
    )) {
      const supplied = array?.[position];
      const fold = origin
        ? undefined
        : readFoldProjection(state, source, position, entries, supplied);
      const itemPath = [...path, position];
      const itemParent: ProjectionParent = {
        source,
        pointer,
        isLive: isLive && isArrayBranch && position < admitted,
        origin,
        ancestors,
        declarations,
        gateFrame,
        itemEdge: template.prefixItems?.[position] ? 'prefix' : 'item',
        fold,
        usesFoldInput,
        rank: [...rank, template.childEntries.length + position],
      };
      const input = fold ? fold.value : supplied;
      if (entries.length < 2) {
        for (const entry of entries)
          children.push(
            projectField(state, entry.node, itemPath, itemParent, input, entry),
          );
        continue;
      }
      const solved = solvePositionField(
        entries.map((entry) =>
          prepareFieldProjection(
            state,
            entry.node,
            itemPath,
            itemParent,
            input,
            entry,
          ),
        ),
        fold,
      );
      children.push(
        projectField(
          state,
          solved.template,
          itemPath,
          itemParent,
          input,
          entries.find(({ node }) => node === solved.template),
          solved,
        ),
      );
    }
  }
  const value = isObjectBranch
    ? assembleObject(template, children, choices.propertyOrder, object)
    : isArrayBranch
      ? assembleArray(template, array, children)
      : interpretFieldSource(raw, types, path);
  const output = isLive
    ? projectValue(value, choices, path.length === 0)
    : undefined;
  return bindProjectedSchema({
    pointer,
    template,
    origin,
    fold: prepared.bindsFold === false ? undefined : parent?.fold,
    recursion: canReuseChildren ? undefined : demand,
    array:
      isLive && isArrayBranch
        ? { boundLength, requestedLength, origin }
        : undefined,
    isLive,
    rank,
    isRequired:
      template.kind !== 'virtual' &&
      name !== undefined &&
      parent?.requiredNames?.includes(name) === true,
    declarations,
    selected,
    source,
    types,
    hasTypeConflict: prepared.hasTypeConflict,
    hasCombinedTypes: prepared.hasCombinedTypes === true,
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
