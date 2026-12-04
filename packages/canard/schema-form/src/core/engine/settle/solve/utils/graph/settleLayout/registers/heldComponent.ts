import type { DerivedResult } from '../../../../types/derivedResult';
import type { RegisterCell } from './LayoutRegisters';

/** Terminal value evidence for a component's next canonical held computation. */
export interface HeldComponent {
  /** Current held cells, aligned with the occurrence order. */
  readonly cells: RegisterCell<DerivedResult> | readonly RegisterCell<DerivedResult>[];
  /** Every target is a terminal scalar with scalar inputs and stable held data. */
  readonly hasStableScalars: boolean;
}
