import { EMPTY_ARRAY } from '@winglet/common-utils/constant';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintChildEntry, BlueprintNode } from '../../../../blueprint';
import type { FieldPath } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type { ProjectionParent } from '../../types/projectionParent';
import type { ProjectionState } from '../../types/projectionState';
import { readChildControlDeclarations } from '../selection/readChildControlDeclarations';
import { readVirtualMemberDeclarations } from '../selection/readVirtualMemberDeclarations';
import { OWN_DECLARATION } from '../selection/declarationBinding';
import { selectDeclarations } from '../selection/selectDeclarations';
import { readFieldSource } from '../source/readFieldSource';
import { readCheckpointSource } from './prepareFieldProjection/readCheckpointSource';
import { bindOwnDeclaration } from './prepareFieldProjection/bindOwnDeclaration';

/**
 * Bind an occurrence and select its declarations without interpreting its source or visiting children.
 * @param state - Store and condition decisions for this calculation
 * @param template - Blueprint occurrence whose declarations are considered
 * @param path - Current token address of the occurrence
 * @param parent - Owning field and its declaration frame when present
 * @param supplied - Unsplit source carried by the parent
 * @param entry - Referring edge with occurrence-specific bindings
 * @param sources - Sources of an installed route or the edge’s own source store
 * @returns The source binding, eligible contributions and the route's admission
 */
export function prepareFieldProjection(
  state: ProjectionState,
  template: BlueprintNode,
  path: FieldPath,
  parent?: ProjectionParent,
  supplied?: ModelValue,
  entry?: BlueprintChildEntry,
  sources = parent?.sources,
) {
  const slot = state.input.resolveSourceSlot(path, template.id, parent?.source.slot);
  const checkpointSource =
    parent && sources === state.input.sources
      ? readCheckpointSource(state.input, slot)
      : undefined;
  const { source: bound, installed } = checkpointSource
    ? { source: checkpointSource, installed: checkpointSource }
    : readFieldSource(
        state.input,
        slot,
        template,
        path,
        parent?.source,
        supplied,
        sources,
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
  const declarations = own.map((authored) => {
    const declaration = bindOwnDeclaration(authored, gateFrame, typeAnchor);
    if (state.candidate) Object.defineProperty(declaration, OWN_DECLARATION, {
      value: { authored, pointer, gateParent: gateFrame.parent, typeAnchor },
    });
    return declaration;
  });
  for (const control of controls) declarations.push(control);
  if (parent?.groups?.length && typeof name === 'string')
    for (const member of readVirtualMemberDeclarations(
      parent.groups,
      parent,
      own,
      name,
      gateFrame,
    ))
      declarations.push(member);
  const selected = selectDeclarations(state, declarations, pointer);
  const isAdmitted = parent?.isLive ?? true;
  const isLive =
    isAdmitted && selected.some(({ role }) => role === 'declaration');

  return {
    template,
    entry,
    bound,
    installedSource: !sources || sources === state.input.sources ? installed : undefined,
    isSourceReused: checkpointSource !== undefined,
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
