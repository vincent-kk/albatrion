import { hasBranchLayout } from '../../../../utils/nodeIdentity/hasBranchLayout';
import type { CommitInput } from '../../../types/commit';
import type { FieldSource } from '../../../types/sourceState';
import { StoreOverlay } from '../../../utils/sources/StoreOverlay';
import { installTerminalSource } from '../../../utils/sources/installTerminalSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';

/**
 * Install the selected strategy representation and remove the descendants consumed by closure.
 * @param input - The chosen checkpoint with its final field and source facts.
 * @returns Scoped strategy edits, available to departure planning and source publication.
 */
export function planStrategySources(
  input: Extract<CommitInput, { kind: 'solved' }>,
): StoreOverlay<string, FieldSource> {
  const sources = new StoreOverlay(input.sources);
  const { blueprint } = input;
  for (const field of input.solved.fields.values()) {
    if (field.slot === undefined) continue;
    const source = sources.get(field.slot);
    if (!source) continue;
    const template = field.selectedTemplate ?? blueprint.nodes[field.template];
    if (!field.terminalSource) {
      if (
        hasBranchLayout(source.nodeType, template.hasUnionLayoutChildren) &&
        source.lastStrategy !== field.strategy
      )
        sources.set(source.slot, { ...source, lastStrategy: field.strategy }, 'none');
      continue;
    }
    installTerminalSource(
      sources,
      template,
      source,
      field.terminalSource.value,
      readStorageTemplates(blueprint.root, source.path),
      true,
    );
  }
  for (const [slot, opening] of input.strategyOpenings ?? []) {
    const source = sources.get(slot);
    if (
      source?.storage !== 'split' ||
      source.instance !== opening.source.instance ||
      (source.instance !== undefined &&
        input.solved.fields.has(source.instance))
    )
      continue;
    installTerminalSource(
      sources,
      blueprint.nodes[source.template],
      source,
      opening.source.value,
      readStorageTemplates(blueprint.root, source.path),
      true,
    );
  }
  return sources;
}
