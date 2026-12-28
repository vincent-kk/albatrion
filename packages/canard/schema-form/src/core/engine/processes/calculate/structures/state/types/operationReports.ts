import type { Report } from '../../contract/types/operationOutcome';

/** A report about a rule or a declaration somebody wrote, which has a place in the authored order. */
export type DeclarationReport = Extract<
  Report,
  { readonly host: unknown } | { readonly kind: 'typeConflict' }
>;

/** Such a report with the field it is about. */
export interface PlacedReport<Kind extends DeclarationReport = DeclarationReport> {
  /** An occurrence at the address of the field, live or not. */
  readonly id: number;
  /** What the outcome says. */
  readonly report: Kind;
}

/** What one operation has to say beside its changes, before it is put in order. */
export interface OperationReports {
  /** What was wrong with the input itself, in the order it was found. */
  readonly warnings: readonly Report[];
  /** What the rules did wrong, in any order. */
  readonly failures: readonly PlacedReport[];
}
