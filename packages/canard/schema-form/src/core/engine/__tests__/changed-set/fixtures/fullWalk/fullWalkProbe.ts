import type { SolveInput } from '../../../../settle/types/solve';
import type { LayoutEquationResult } from '../../../../settle/solve/types/equationResult';
import type { LayoutEquationResult as FrozenLayoutEquationResult } from '../../../../settle/solve/__tests__/fixtures/frozenSolve/types/equationResult';
import type { SolveJournalDraft } from '../../../../settle/solve/types/projectionState';
import type { collectSolvedView } from '../../../../settle/solve/utils/view/collectSolvedView';
import type {
  FrozenView,
  FrozenWalkMutation,
} from './frozen/core/engine/settle/solve/utils/view/collectSolvedView';

/** What the product view walk returns. */
export type ProductView = ReturnType<typeof collectSolvedView>;

/** One frame the product walk took, as `takeProjectedReading` handed it out. */
export interface TakenFrame {
  /** Pointer of the frame's field. */
  readonly pointer: string;
  /** Whether the field is live. */
  readonly isLive: boolean;
  /** Whether the frame lets the occurrence allocate. */
  readonly canAllocate: boolean;
  /** Whether an ancestor's advance overwrites the occurrence. */
  readonly isOverwritten: boolean;
  /** Lifetime the frame names as the parent. */
  readonly parent: number | undefined;
  /** Typed slot of the frame's field. */
  readonly slot: string;
  /** What the product's slot bindings answered for that slot when the frame was taken. */
  readonly bindingAtTake: number | undefined;
  /** Lifetime the field's own source carried when the frame was taken. */
  readonly sourceInstance: number | undefined;
  /** Whether the field's layout is dormant, so that a not live field without a lifetime is skipped. */
  readonly isDormantLayout: boolean;
  /** Index in `frames` of the frame whose field pushed this one; absent for the root. */
  readonly parentIndex: number | undefined;
}

/** One call of the product view walk, with the frozen walk run on the same solution. */
export interface ViewCall {
  /** Input of the Solve. */
  readonly input: SolveInput;
  /** Solution handed to the view. */
  readonly solution: LayoutEquationResult;
  /** The Solve's journal draft, the same object the Solve returns. */
  readonly journal: SolveJournalDraft | undefined;
  /** Sizes of the journal's sets when the view started. */
  readonly journalAtStart: JournalSizes;
  /** Sizes of the journal's sets when the product view returned. */
  journalAtProductEnd?: JournalSizes;
  /** Sizes of the journal's sets when the frozen view returned. */
  journalAtFrozenEnd?: JournalSizes;
  /** Frames the product walk took, in order. */
  readonly frames: TakenFrame[];
  /** The product's result. */
  product?: ProductView;
  /** The frozen walk's result, absent when the probe runs no frozen walk. */
  frozen?: FrozenView;
  /** The solution the frozen walk received: the product's without its flag equations (D139). */
  frozenSolution?: FrozenLayoutEquationResult;
}

/** Sizes of a journal draft's sets at one moment. */
export interface JournalSizes {
  readonly computed: number;
  readonly registerTargets: number;
  readonly entered: number;
  readonly departed: number;
  readonly moved: number;
}

/** Listeners and switches of the full-walk probe of one test worker. */
export const fullWalkProbe: {
  /** Journal draft of the Solve now running. */
  journal?: SolveJournalDraft;
  /** Frames of the view walk now running, when one is open. */
  frames?: TakenFrame[];
  /** Index of the frame that pushed each projected field, for the view walk now running. */
  parents?: WeakMap<object, number>;
  /** The last frame taken that pushes its children, whose children are indexed at the next take. */
  pushing?: { readonly field: object; readonly index: number };
  /** Slot bindings of the view walk now running. */
  bindings?: { get(slot: string): number | undefined };
  /** Journal growth inside each late reader of the running Solve, by reader name. */
  lateGrowth?: Map<string, number>;
  /** Run the frozen walk after the product's; default true. */
  runsFrozenWalk?: boolean;
  /** A deliberate defect of the frozen walk. */
  mutation?: FrozenWalkMutation;
  /** Called before the product view walk starts. */
  onViewStart?: (call: ViewCall) => void;
  /** Called after both walks returned. */
  onView?: (call: ViewCall) => void;
} = {};

/**
 * Read the sizes of a journal draft's sets.
 * @param journal - A Solve's journal draft
 * @returns The five sizes, zero when there is no draft
 */
export function readJournalSizes(journal: SolveJournalDraft | undefined): JournalSizes {
  return {
    computed: journal?.computed.size ?? 0,
    registerTargets: journal?.registerTargets.size ?? 0,
    entered: journal?.entered.size ?? 0,
    departed: journal?.departed.size ?? 0,
    moved: journal?.moved.size ?? 0,
  };
}

/** Remove every listener and switch so that one test's observations never reach another's. */
export function disarmFullWalkProbe(): void {
  fullWalkProbe.runsFrozenWalk = undefined;
  fullWalkProbe.mutation = undefined;
  fullWalkProbe.onViewStart = undefined;
  fullWalkProbe.onView = undefined;
}
