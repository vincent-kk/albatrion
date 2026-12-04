import type { BlueprintNode, SchemaTypeName } from '../../../../../blueprint';
import type { NodeStrategy } from '../../../../../types/strategy';
import type { FieldPath } from '../../../../types/address';
import type { SolveInput } from '../../../../types/solve';
import type { SourceTransition } from '../../../../types/sourceCandidate';
import type { FieldSource } from '../../../../types/sourceState';
import type { ProjectionState } from '../../../types/projectionState';
import { readSlotStrategy } from '../../../../utils/sources/readSlotStrategy';
import { readSelectedSourceValue } from '../../source/readSelectedSourceValue';
import { readTerminalReplacement } from '../../source/readTerminalReplacement';

/** Source facts and selected ownership of a single field. */
interface StrategyProjectionInput {
  /** Solve input with the selected candidate's source store installed. */
  readonly input: SolveInput;
  /** Bound source before any formula or output projection. */
  readonly source: FieldSource;
  /** Typed occurrence address for a whole terminal replacement. */
  readonly path: FieldPath;
  /** Selected kinds for the current layout's source read. */
  readonly types: readonly SchemaTypeName[];
  /** Storage layouts in their declared order. */
  readonly templates: readonly BlueprintNode[];
  /** Strategy selected by the current contributions, when admitted. */
  readonly strategy: NodeStrategy | undefined;
  /** A live address can open or become opaque. */
  readonly isLive: boolean;
  /** Source ownership change being staged for the completed projection. */
  readonly transition: SourceTransition | undefined;
  /** Whether a closing ancestor consumes accepted child values. */
  readonly composesParentClosure: boolean;
  /** Selected source tree when this binding does not use the requesting layout's store. */
  readonly alternateSources?: SolveInput['sources'];
}

/**
 * Read how one selected occurrence uses, opens or closes its current source.
 * @param settings - Selected ownership and bound source for the exact occurrence
 * @returns Opaque transfer, branch opening and the source read for this occurrence
 */
export function readProjectionStrategy({
  input,
  source,
  path,
  types,
  templates,
  strategy,
  isLive,
  transition,
  composesParentClosure,
  alternateSources,
}: StrategyProjectionInput) {
  const isOpaque = strategy === 'terminal' && isLive;
  const priorOpening = input.strategyOpenings?.get(source.slot);
  const keptStrategy = readSlotStrategy(source);
  const hasSplitSource = source.storage === 'split';
  const opens =
    !priorOpening &&
    strategy === 'branch' &&
    isLive &&
    keptStrategy === 'terminal' &&
    !hasSplitSource;
  const replacement =
    isOpaque && (keptStrategy === 'branch' || hasSplitSource || priorOpening)
      ? readTerminalReplacement(input.provenance, path)
      : undefined;
  const previousTerminal =
    isOpaque && !transition && hasSplitSource
      ? input.terminalSources?.get(source.slot)
      : undefined;
  const terminalInput =
    replacement ??
    previousTerminal ??
    (isOpaque && priorOpening && hasSplitSource
      ? { value: priorOpening.source.value }
      : undefined);
  const isClosing = isOpaque && keptStrategy === 'branch' && !terminalInput;
  const composesClosure = isClosing || composesParentClosure;
  const readHeld = (current: ProjectionState) =>
    terminalInput
      ? terminalInput.value
      : readSelectedSourceValue(
          alternateSources ? { ...current.input, sources: alternateSources } : current.input,
          source,
          types,
          isLive && strategy === 'terminal' && !isClosing,
          templates,
          current.computed,
        );
  return {
    isOpaque,
    isClosing,
    composesClosure,
    hasSplitSource,
    opens,
    priorOpening,
    terminalInput,
    readHeld,
  };
}
