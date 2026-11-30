import type { BlueprintNode } from '../../../../blueprint';
import type { FieldSource } from '../../../types/sourceState';
import type { WriteStep } from '../../../types/writeStep';
import { collectSourceSubtree } from '../../../utils/sources/collectSourceSubtree';

/**
 * Preserve the current fold's source before its first effective write in this step.
 * @param step - The transaction that will pass its supplied input to the next Solve.
 * @param source - Item or ordinary binding about to be written.
 * @param template - Layout describing the source and its descendants.
 */
export function recordItemFoldWrite(
  step: WriteStep,
  source: FieldSource,
  template: BlueprintNode,
): void {
  if (source.isCurrentItemFold && !step.itemWrites.has(source.slot))
    step.itemWrites.set(
      source.slot,
      collectSourceSubtree(step.sources, template, source.slot),
    );
}
