import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { mergeEffectiveSchema } from '../../../../blueprint';
import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { HandlerContext } from '../../../types/solvedState';
import type { FieldSource } from '../../../types/sourceState';
import type { FormulaOrigin } from '../../types/arrayProjection';
import type { BoundDeclaration } from '../../types/boundDeclaration';
import type { ModelObject } from '../../types/modelObject';
import type { ProjectedField } from '../../types/projectedField';
import type { ProjectionState } from '../../types/projectionState';
import { readChildControlDeclarations } from '../selection/readChildControlDeclarations';
import { readSelectedControl } from '../selection/readSelectedControl';
import { readSelectedOptions } from '../selection/readSelectedOptions';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { selectDeclarations } from '../selection/selectDeclarations';
import { readFieldSource } from '../source/readFieldSource';
import { assembleArray } from './assembleArray';
import { assembleObject } from './assembleObject';
import { interpretFieldSource } from './interpretFieldSource';
import { projectValue } from './projectValue';
import { readArrayBindings } from './readArrayBindings';
import { readRecursiveDemand } from './readRecursiveDemand';
import { readVirtualTuples } from './readVirtualTuples';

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
    ancestors: ReadonlySet<number>;
    declarations: readonly BoundDeclaration[];
  },
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
): ProjectedField => {
  const source = readFieldSource(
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
  const declarations =
    parent && name !== undefined
      ? [
          ...own,
          ...readChildControlDeclarations(
            parent.declarations,
            parent.pointer,
            own,
            name,
          ),
        ]
      : own;
  const selected = selectDeclarations(state, declarations, pointer);
  const isLive =
    (parent?.isLive ?? true) &&
    selected.some(({ role }) => role === 'declaration');
  const effective = mergeEffectiveSchema(
    template,
    selected.map(({ id }) => id),
    { mode: 'runtime' },
  );
  const types = readSelectedTypes(template, effective);
  const choices = readSelectedOptions(selected);
  const effectiveSchema = effective.schema;
  const schema =
    typeof effectiveSchema === 'boolean' ||
    isPlainObject<Exclude<HandlerContext['jsonSchema'], boolean>>(
      effectiveSchema,
    )
      ? effectiveSchema
      : {};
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
  const raw =
    template.kind === 'virtual'
      ? undefined
      : applied
        ? applied.value
        : parent?.origin
          ? supplied
          : source.value;
  const assemblySource = origin
    ? { ...source, array: undefined, extras: undefined }
    : source;
  const object = isPlainObject<ModelObject>(raw) ? raw : undefined;
  const array = isArray(raw) ? raw : undefined;
  const installedLength =
    source.array?.length ?? (isArray(source.value) ? source.value.length : 0);
  const boundLength = Math.max(
    installedLength,
    state.arrayPositions.get(source.slot) ?? 0,
  );
  const requestedLength = assemblySource.array?.length ?? array?.length ?? 0;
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
    ? state.input.sources.get(source.slot)?.value
    : source.value;
  const hasSuppliedShape =
    suppliedValue !== null && typeof suppliedValue === 'object';
  const isDeferred =
    parent?.ancestors.has(template.id) &&
    !hasSuppliedShape &&
    !state.recursivePositions.has(source.slot);
  const ancestors = new Set(parent?.ancestors).add(template.id);
  const discoverChildren =
    template.strategy === 'branch' &&
    template.kind !== 'virtual' &&
    !isDeferred;
  const children: ProjectedField[] = discoverChildren
    ? template.childEntries.map((child) =>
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
    for (const { entry: child, position } of readArrayBindings(
      template,
      boundLength,
    ))
      children.push(
        projectField(
          state,
          child.node,
          [...path, position],
          {
            source,
            pointer,
            isLive: isLive && isArrayBranch && position < admitted,
            origin,
            ancestors,
            declarations,
          },
          array?.[position],
          child,
        ),
      );
  }
  const value = isObjectBranch
    ? assembleObject(
        template,
        children,
        choices.propertyOrder,
        object,
        assemblySource.extras,
      )
    : isArrayBranch
      ? assembleArray(template, assemblySource, array, children)
      : interpretFieldSource(raw, types, path);
  const output = isLive
    ? projectValue(value, choices, path.length === 0)
    : undefined;
  return {
    pointer,
    template,
    origin,
    recursion:
      isLive && isDeferred && (isObjectBranch || isArrayBranch)
        ? readRecursiveDemand(source, selected, origin)
        : undefined,
    array:
      isLive && isArrayBranch
        ? { boundLength, requestedLength, origin }
        : undefined,
    isLive,
    declarations,
    selected,
    source,
    types,
    hasTypeConflict: effective.hasTypeConflict,
    raw,
    schemaPath: template.schemaPath,
    schema,
    children: isObjectBranch ? readVirtualTuples(children) : children,
    value,
    output,
  };
};
