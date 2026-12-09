import type { Solved } from '../solve';
import type { Field, Lineage, Reading, Slot, Value } from '../types';

/** Layout and invariants shared between writes and solves in one settlement. */
export interface SettlementWork {
  /** Current slots and their addresses. */
  fields: Field[];
  /** Most recent successful Solve indexed by lifetime. */
  prior: Map<number, Reading>;
  /** Lifetimes live in at least one completed Solve of this settlement. */
  liveDuringSolve: Set<number>;
  /** Effective whole-ancestor writes since the prior Solve. */
  whole: Set<string>;
  /** Slots with supplied input since the prior Solve. */
  supplied: WeakMap<Slot, 'whole' | 'descendant'>;
  /** As-written membership of whole replacements in the current write layer. */
  replacements?: WeakMap<Slot, Value>;
  /** Caller input usable by a later candidate at the same occurrence. */
  callerSupplied: WeakMap<Slot, Value>;
  /** Current layer's carried budget charges. */
  lineage: Lineage;
  /** Most recent solved layout if the settlement has computed one. */
  current?: Solved;
}
