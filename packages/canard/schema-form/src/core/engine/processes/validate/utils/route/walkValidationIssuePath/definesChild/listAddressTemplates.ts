import { isCanonicalArrayIndex } from '../../../../../../foundations/utils/paths/isCanonicalArrayIndex';
import { type BlueprintNode, getChildEntries, getItemEntries } from '../../../../../../structures/blueprint';
import type { FieldNodeRecord } from '../../../../../../structures/record';

/** List the templates of every node that can stand at the address of a node; none for the form itself, which has one node. */
export const listAddressTemplates = <Self extends FieldNodeRecord<Self>>({
  name,
  __parent__: parent,
}: Self): BlueprintNode[] =>
  (!parent
    ? []
    : isCanonicalArrayIndex(name)
      ? [
          ...getChildEntries(parent.blueprintNode, name),
          ...getItemEntries(parent.blueprintNode, Number(name)),
        ]
      : getChildEntries(parent.blueprintNode, name)
  ).map((entry) => entry.node);
