import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { mergeEffectiveSchema } from '../../../../blueprint';
import type {
  BlueprintChildEntry,
  BlueprintNode,
  SchemaTypeName,
} from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { FieldSource } from '../../../types/sourceState';
import type { FormulaOrigin } from '../../types/arrayProjection';
import type { BoundDeclaration, GateFrame } from '../../types/boundDeclaration';
import type { FoldProjection } from '../../types/foldProjection';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { readChildControlDeclarations } from '../selection/readChildControlDeclarations';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedOptions } from '../selection/readSelectedOptions';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readVirtualMemberDeclarations } from '../selection/readVirtualMemberDeclarations';
import { selectDeclarations } from '../selection/selectDeclarations';
import { readFieldSource } from '../source/readFieldSource';
import { readFoldProjection } from '../source/readFoldProjection';
import { readSelectedSourceValue } from '../source/readSelectedSourceValue';
import { readSplitContainerLayout } from '../../../utils/sources/readSplitContainerLayout';
import { wasSupplied } from '../source/wasSupplied';
import { assembleArray } from './assembleArray';
import { assembleObject } from './assembleObject';
import { interpretFieldSource } from './interpretFieldSource';
import { projectValue } from './projectValue';
import { readArrayBindings } from './readArrayBindings';
import { readRecursiveDemand } from './readRecursiveDemand';
import { readVirtualTuples } from './readVirtualTuples';
import { resolvePositionFolds } from './resolvePositionFolds';
import { bindProjectedSchema } from './utils/bindProjectedSchema';

/**
 * Read a field and assemble its children without modifying any store slot.
 * @param state - Store and the current occurrence decisions
 * @param template - Blueprint occurrence to read
 * @param path - Current token address of the occurrence
 * @param parent - Owning source, current pointer and shape admission when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring property binding when the template has edge-specific declaration data
 * @returns The field's local and published readings
 */
export const projectField = (
  state: ProjectionState,
  template: BlueprintNode,
  path: FieldPath,
  parent?: {
    source: FieldSource;
    pointer: string;
    isLive: boolean;
    origin?: FormulaOrigin;
    fold?: FoldProjection;
    usesFoldInput?: boolean;
    ancestors: ReadonlySet<string>;
    declarations: readonly BoundDeclaration[];
    frame?: GateFrame;
    requiredNames?: readonly unknown[];
    rank: readonly number[];
    host?: BlueprintNode;
    /** The owner's virtual group edges, which declare controls for their members. */
    groups?: readonly BlueprintChildEntry[];
    /** Static types of an item position whose live folds share no kind; marks the conflict. */
    conflictTypes?: readonly SchemaTypeName[];
  },
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
): ProjectedField => {
  const bound = readFieldSource(
    state.input,
    template,
    path,
    parent?.source,
    supplied,
  );
  const name = path.at(-1);
  const pointer =
    name === undefined ? '' : appendSegment(parent?.pointer ?? '', name);
  const own = entry?.declarations ?? template.declarations;
  const controls =
    parent && name !== undefined
      ? readChildControlDeclarations(
          parent.declarations,
          parent.pointer,
          own,
          name,
        )
      : EMPTY_ARRAY;
  const frame: GateFrame = {
    pointer,
    addresses: new Set(own.map(({ path }) => path)),
    entry,
    parent: parent?.frame,
  };
  const declarations = [
    ...own.map((declaration) => ({ ...declaration, frame })),
    // Controls an owner declares for this child carry the owner's gates, bound where the owner is.
    ...controls.map((declaration) => ({
      ...declaration,
      frame: parent?.frame,
    })),
    ...(parent?.groups?.length && typeof name === 'string'
      ? readVirtualMemberDeclarations(
          parent.groups,
          parent.pointer,
          parent.frame,
          own,
          name,
        )
      : EMPTY_ARRAY),
  ];
  const selected = selectDeclarations(state, declarations, pointer);
  const isLive =
    (parent?.isLive ?? true) &&
    selected.some(({ role }) => role === 'declaration');
  const pendingInput = parent?.fold?.pendingInput;
  const source =
    isLive &&
    !pendingInput?.isCurrentItemFold &&
    pendingInput?.instance !== undefined &&
    bound.instance === undefined
      ? { ...bound, instance: pendingInput.instance }
      : bound;
  const effective = mergeEffectiveSchema(
    template,
    selected.map(({ id }) => id),
    { mode: 'runtime' },
    state.schemaMemo,
  );
  const types =
    parent?.conflictTypes ?? readSelectedTypes(template, effective, selected);
  const requiredNames =
    typeof effective.schema === 'object' &&
    isArray(effective.schema.required)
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
  const wasLive =
    source.instance !== undefined &&
    state.input.previouslyLiveInstances.has(source.instance);
  const isDeferred =
    isRecursive &&
    !wasLive &&
    !hasSuppliedShape &&
    !state.recursivePositions.has(source.slot) &&
    !wasSupplied(state.input.provenance, path);
  const ancestors = new Set(parent?.ancestors).add(shapeKey);
  const rank = parent?.rank ?? EMPTY_ARRAY;
  const discoverChildren =
    template.strategy === 'branch' &&
    template.kind !== 'virtual' &&
    !isDeferred &&
    (state.input.suppliedDepthLimit === undefined ||
      path.length < state.input.suppliedDepthLimit);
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
            frame,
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
      const projectFold = (
        index: number,
        isFoldLive: boolean,
        conflictTypes?: readonly SchemaTypeName[],
      ) =>
        projectField(
          state,
          entries[index].node,
          [...path, position],
          {
            source,
            pointer,
            isLive: isFoldLive,
            origin,
            ancestors,
            declarations,
            frame,
            fold,
            usesFoldInput,
            rank: [...rank, template.childEntries.length + position],
            conflictTypes,
          },
          fold ? fold.value : supplied,
          entries[index],
        );
      const isPositionLive = isLive && isArrayBranch && position < admitted;
      children.push(
        ...resolvePositionFolds(
          entries.map((_, index) => projectFold(index, isPositionLive)),
          fold,
          (index, types) => projectFold(index, types !== undefined, types),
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
    fold: parent?.fold,
    recursion:
      isLive && isDeferred && (isObjectBranch || isArrayBranch)
        ? readRecursiveDemand(source, selected, origin)
        : undefined,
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
    hasTypeConflict:
      parent?.conflictTypes !== undefined || effective.hasTypeConflict,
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
