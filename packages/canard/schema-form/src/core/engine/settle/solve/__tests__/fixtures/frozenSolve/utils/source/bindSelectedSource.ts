// Frozen from 5d8267fd8 for the independent Solve oracle.
import type { BlueprintNode } from '../../../../../../../blueprint/index';
import type { SolveInput } from '../../../../../../types/solve';
import type { SourceTransition } from '../../../../../../types/sourceCandidate';
import type { FieldSource } from '../../../../../../types/sourceState';
import { readInstanceSource } from '../../../../../../utils/sources/readInstanceSource';
import { sourceCandidateKey } from '../../../../../../utils/sources/sourceCandidateKey';
import { readSuppliedPortion } from './readSuppliedPortion';

/** A source selected with the store of its owned children. */
interface SourceBinding {
  source: FieldSource;
  sources: SolveInput['sources'];
  transition?: SourceTransition;
}

/** Empty descendants of a candidate that has not yet owned any source. */
const emptySources: SolveInput['sources'] = new Map();

/**
 * Use the current source only when it belongs to this selected node type.
 * @param input - Sources and working candidates of this operation.
 * @param current - Installed binding at the occurrence.
 * @param template - Row from the first selected typed declaration.
 * @param isLive - Whether this occurrence is admitted.
 * @param sources - Source tree of the current owner.
 * @returns Source admitted to this candidate and any change to stage on completion.
 */
export function bindSelectedSource(
  input: SolveInput,
  current: FieldSource,
  template: BlueprintNode,
  isLive: boolean,
  sources: SolveInput['sources'],
): SourceBinding {
  const installed = current.nodeType;
  const kind = isLive
    ? template.kind
    : readInstanceSource(input.callerSources, current)?.nodeType;
  if (installed === undefined || kind === undefined || installed === kind)
    return { source: current, sources };

  const returning = input.candidates
    ?.get(sourceCandidateKey(current))
    ?.get(kind);
  if (returning)
    return {
      source: returning.root,
      sources: returning.tree,
      transition: { previous: current, returning },
    };
  if (!isLive) return { source: current, sources };
  return {
    source: {
      slot: current.slot,
      parentSlot: current.parentSlot,
      parent: current.parent,
      ...(current.itemMembership && { itemMembership: current.itemMembership }),
      path: current.path,
      template: template.id,
      nodeType: kind,
      value: readSuppliedPortion(
        input.callerProvenance
          ? [...input.callerProvenance, ...input.provenance]
          : input.provenance,
        current.path,
      ),
    },
    sources: emptySources,
    transition: { previous: current },
  };
}
