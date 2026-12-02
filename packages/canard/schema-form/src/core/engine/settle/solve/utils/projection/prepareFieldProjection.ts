import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { ProjectionParent } from '../../types/projectionParent';
import type { ProjectionState } from '../../types/projectionState';
import { readChildControlDeclarations } from '../selection/readChildControlDeclarations';
import { readVirtualMemberDeclarations } from '../selection/readVirtualMemberDeclarations';
import { selectDeclarations } from '../selection/selectDeclarations';
import { readFieldSource } from '../source/readFieldSource';

/**
 * Bind an occurrence and select its declarations without interpreting its source or visiting children.
 * @param state - Store and condition decisions for this calculation
 * @param template - Blueprint occurrence whose declarations are considered
 * @param path - Current token address of the occurrence
 * @param parent - Owning field and its declaration frame when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring edge with occurrence-specific bindings
 * @returns The source binding, eligible contributions and the route's admission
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
    parent?.sources,
  );
  const name = path.at(-1);
  const pointer =
    name === undefined ? '' : appendSegment(parent?.pointer ?? '', name);
  const gateFrame = { pointer, parent: parent?.gateFrame };
  const own = entry?.declarations ?? template.declarations;
  const typeAnchor = own.find(
    ({ role, context, gates }) =>
      role === 'declaration' && context === 'conjunction' && gates.length === 0,
  )?.ownTypes;
  const controls =
    parent && name !== undefined
      ? readChildControlDeclarations(
          parent.declarations,
          parent.pointer,
          own,
          name,
          gateFrame,
          parent.itemEdge ?? 'property',
        )
      : EMPTY_ARRAY;
  const declarations = [
    ...own.map((declaration) => ({
      ...declaration,
      ownTypes: declaration.ownTypes,
      ...(declaration.strategyVote !== undefined && {
        strategyVote: declaration.strategyVote,
      }),
      ...(declaration.isDeclaredInFragment && {
        isDeclaredInFragment: declaration.isDeclaredInFragment,
      }),
      ...(typeAnchor !== undefined && { typeAnchor }),
      gateFrame,
    })),
    ...controls,
    ...(parent?.groups?.length && typeof name === 'string'
      ? readVirtualMemberDeclarations(
          parent.groups,
          parent,
          own,
          name,
          gateFrame,
        )
      : EMPTY_ARRAY),
  ];
  const selected = selectDeclarations(state, declarations, pointer);
  const isAdmitted = parent?.isLive ?? true;
  const isLive =
    isAdmitted && selected.some(({ role }) => role === 'declaration');

  return {
    template,
    entry,
    bound,
    name,
    pointer,
    gateFrame,
    declarations,
    selected,
    isAdmitted,
    isLive,
    isDormantLayout: parent?.isDormantLayout === true,
  };
}
