import type { BlueprintNode } from '../../../blueprint';
import { hasBranchLayout } from '../../../utils/nodeIdentity/hasBranchLayout';
import type { ModelValue } from '../../types/modelData';
import type { SourceEditor } from '../../types/sourceInstall';
import type { FieldSource } from '../../types/sourceState';
import { collectSourceSubtree } from './collectSourceSubtree';
import { withOwnSource } from './withOwnSource';

/**
 * Store the terminal payload whole and retire the split bindings it covers.
 * @param sources - Working overlay that receives the binding and tombstones
 * @param template - Row of the terminal owner
 * @param source - Aligned owner whose exact source is being installed
 * @param value - Complete terminal payload; undefined clears the input
 * @param layouts - Authored layouts that can have retained descendants
 * @param commitsStrategy - Whether the chosen endpoint is recording a live terminal commitment
 */
export function installTerminalSource(
  sources: SourceEditor,
  template: BlueprintNode,
  source: FieldSource,
  value: ModelValue,
  layouts: readonly BlueprintNode[],
  commitsStrategy = false,
): void {
  if (commitsStrategy || source.storage === 'split')
    for (const descendant of collectSourceSubtree(
      sources,
      template,
      source.slot,
      layouts,
    ))
      if (descendant.slot !== source.slot)
        sources.set(descendant.slot, undefined);
  const { lastStrategy, ...binding } = source;
  const memory = commitsStrategy
    ? hasBranchLayout(source.nodeType, template.hasUnionLayoutChildren)
      ? 'terminal'
      : undefined
    : lastStrategy;
  sources.set(
    source.slot,
    withOwnSource(
      { ...binding, ...(memory && { lastStrategy: memory }) },
      { storage: 'whole', value },
    ),
  );
}
