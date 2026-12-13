import type { BudgetDeclaration } from './budgetParticipant';

/** Authored formula supplying a calculated container and any inherited portions. */
export interface LayoutAuthority extends BudgetDeclaration {
  /** Field supplying the formula's value. */
  readonly field: number;
  /** Position in authored declaration order. */
  readonly rank: number;
}

/** Calculated container contents awaiting their layout boundary. */
export type LayoutProposal =
  | { readonly kind: 'array'; readonly value: unknown[]; readonly authority: LayoutAuthority }
  | { readonly kind: 'object'; readonly value: Record<string, unknown>; readonly authority: LayoutAuthority };
