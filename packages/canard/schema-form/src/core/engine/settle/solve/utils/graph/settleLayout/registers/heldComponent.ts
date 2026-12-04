import type { DerivedResult } from '../../../../types/derivedResult';
import type { RegisterCell } from './LayoutRegisters';

/** Terminal evidence whose singleton entry also serves as the register cell. */
export type HeldComponent = { readonly hasStableScalars: boolean } &
  (RegisterCell<DerivedResult> | { readonly cells: readonly RegisterCell<DerivedResult>[] });
