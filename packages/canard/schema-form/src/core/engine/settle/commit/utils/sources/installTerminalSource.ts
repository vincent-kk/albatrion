import type { Blueprint } from '../../../../blueprint';
import type { ModelValue } from '../../../types/modelData';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { FieldSource } from '../../../types/sourceState';
import { collectSourceSubtree } from '../../../utils/sources/collectSourceSubtree';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Install the exact opaque payload of a selected or retained terminal.
 * @param blueprint - Authored routes for the owner's live and kept descendants.
 * @param sources - Checkpoint overlay that receives the terminal binding and tombstones.
 * @param source - Same-type owner whose terminal membership replaces the split layout.
 * @param value - Complete payload; undefined represents an absent source.
 */
export function installTerminalSource(
  blueprint: Blueprint,
  sources: SourceEditor,
  source: FieldSource,
  value: ModelValue,
): void {
  const template = blueprint.nodes[source.template];
  const layouts = readStorageTemplates(blueprint.root, source.path);
  for (const descendant of collectSourceSubtree(
    sources,
    template,
    source.slot,
    layouts,
  ))
    if (descendant.slot !== source.slot)
      sources.set(descendant.slot, undefined);
  const {
    object: _object,
    array: _array,
    rawContainer: _container,
    lastStrategy: _strategy,
    ...binding
  } = source;
  sources.set(source.slot, {
    ...binding,
    ...((source.nodeType === 'object' ||
      source.nodeType === 'array' ||
      source.nodeType === 'union') && { lastStrategy: 'terminal' }),
    storage: 'whole',
    value,
  });
}
