import type { ModelData } from '../../types/modelData';

/** Count and most recent charged input for a declaration in a loop component. */
export interface LoopCharge {
  /** Complete input tuple used by the latest charge. */
  readonly inputs: readonly ModelData[];
  /** Number of initial or changed evaluations across this solve's layouts. */
  readonly count: number;
}
