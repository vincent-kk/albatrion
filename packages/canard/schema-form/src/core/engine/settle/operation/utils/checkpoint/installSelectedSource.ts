import type { Blueprint } from '../../../../blueprint';
import type { SolvedView } from '../../../types/solvedState';
import type {
  SourceCandidate,
  SourceTransition,
} from '../../../types/sourceCandidate';
import type { SourceEditor } from '../../../types/sourceInstall';
import type { FieldSource } from '../../../types/sourceState';
import { collectSourceSubtree } from '../../../utils/sources/collectSourceSubtree';
import { installRawSource } from '../../../utils/sources/installRawSource';
import { readStorageTemplates } from '../../../utils/sources/readStorageTemplates';
import { sourceCandidateKey } from '../../../utils/sources/sourceCandidateKey';

/**
 * Switch one working occurrence after a Solve selects a different lifetime.
 * @param blueprint - All authored layouts that can own children of this binding.
 * @param sources - Working source overlay of this completed solution.
 * @param candidates - Displaced trees retained only through this operation.
 * @param change - Previous and returning candidate when the latter already exists.
 * @param source - Entering source with its assigned lifetime and owner.
 * @param view - Selected view used when installing any supplied payload.
 */
export function installSelectedSource(
  blueprint: Blueprint,
  sources: SourceEditor,
  candidates: Map<
    string,
    Map<NonNullable<FieldSource['nodeType']>, SourceCandidate>
  >,
  change: SourceTransition,
  source: FieldSource,
  view: SolvedView,
): void {
  const { previous, returning } = change;
  const layouts = readStorageTemplates(blueprint.root, previous.path);
  const tree = collectSourceSubtree(
    sources,
    blueprint.nodes[previous.template],
    previous.slot,
    layouts,
  );
  if (previous.nodeType !== undefined) {
    const key = sourceCandidateKey(previous);
    const kinds = candidates.get(key) ?? new Map();
    candidates.set(key, kinds);
    kinds.set(previous.nodeType, {
      root: previous,
      tree: new Map(tree.map((entry) => [entry.slot, entry])),
    });
    if (returning?.root.nodeType !== undefined)
      kinds.delete(returning.root.nodeType);
  }
  for (const { slot } of tree) sources.set(slot, undefined);
  if (returning) {
    for (const entry of returning.tree.values()) sources.set(entry.slot, entry);
    sources.set(source.slot, source);
  } else {
    const field =
      source.instance === undefined
        ? undefined
        : view.fields.get(source.instance);
    const template =
      field?.selectedTemplate ?? blueprint.nodes[source.template];
    const parent =
      source.parent === undefined ? undefined : view.fields.get(source.parent);
    installRawSource(
      {
        sources,
        baseline: view,
        useSelectedStrategy: blueprint.useSelectedStrategy,
        mode: 'replace',
      },
      template,
      source,
      source.value,
      parent && (parent.selectedTemplate ?? blueprint.nodes[parent.template]),
      layouts,
    );
  }
}
