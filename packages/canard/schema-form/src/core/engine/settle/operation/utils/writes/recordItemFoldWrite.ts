import type { BlueprintNode } from '../../../../blueprint';
import type { FieldSource } from '../../../types/sourceState';
import type { WriteStep } from '../../../types/writeStep';
import { isLoadScope } from '../../../utils/loadProtection/isLoadScope';
import { collectSourceSubtree } from '../../../utils/sources/collectSourceSubtree';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Preserve the current fold's source before its first effective write in this step.
 * A source inside a reset's scope is initialized by that reset, so its preserved
 * source is empty and a departing fold there keeps no source.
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
      isLoadScope(step.load, source.path)
        ? []
        : collectSourceSubtree(
            step.sources,
            template,
            source.slot,
            readStorageTemplates(step.blueprint.root, source.path),
          ),
    );
}
