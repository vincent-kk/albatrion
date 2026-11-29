import type { Solved } from '../solve';
import type { Field, GateDecision, Lineage, Reading } from '../types';

/** Layout and invariants shared between writes and solves in one settlement. */
export interface SettlementWork {
  /** Current slots and their addresses. */
  fields: Field[];
  /** Most recent successful Solve indexed by lifetime. */
  prior: Map<number, Reading>;
  /** Most recent successful gate decisions available to this Solve. */
  previousGates?: Map<string, GateDecision>;
  /** Effective whole-ancestor writes since the prior Solve. */
  whole: Set<string>;
  /** Current layer's carried budget charges. */
  lineage: Lineage;
  /** Most recent solved layout if the settlement has computed one. */
  current?: Solved;
}
