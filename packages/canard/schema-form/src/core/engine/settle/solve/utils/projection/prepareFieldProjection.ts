import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { mergeEffectiveSchema } from '../../../../blueprint';
import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { GateFrame } from '../../types/boundDeclaration';
import type { ProjectionParent } from '../../types/projectionParent';
import type { ProjectionState } from '../../types/projectionState';
import { readChildControlDeclarations } from '../selection/readChildControlDeclarations';
import { readSelectedTypes } from '../selection/readSelectedTypes';
import { readVirtualMemberDeclarations } from '../selection/readVirtualMemberDeclarations';
import { selectDeclarations } from '../selection/selectDeclarations';
import { readFieldSource } from '../source/readFieldSource';

/**
 * Bind an occurrence and select its declarations without interpreting its source or visiting children.
 * @param state - Store, condition decisions and schema memo for this calculation
 * @param template - Blueprint occurrence whose declarations are considered
 * @param path - Current token address of the occurrence
 * @param parent - Owning field and its declaration frame when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring edge with occurrence-specific bindings
 * @returns The source binding, selections, local types and structural admission
 */
export function prepareFieldProjection(
  state: ProjectionState,
  template: BlueprintNode,
  path: FieldPath,
  parent?: ProjectionParent,
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
) {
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
  const effective = mergeEffectiveSchema(
    template,
    selected.map(({ id }) => id),
    { mode: 'runtime' },
    state.schemaMemo,
  );
  const types = readSelectedTypes(template, effective, selected);

  return {
    template,
    bound,
    name,
    pointer,
    frame,
    declarations,
    selected,
    isLive,
    effective,
    types,
    hasTypeConflict: effective.hasTypeConflict,
  };
}
