/** Frozen formula comparison inputs and its attempted result. */
export interface CoverageRegister {
  readonly key: {
    readonly declaration: string;
    readonly inputs: readonly unknown[];
  };
  readonly strategy: string;
  readonly value: unknown;
  readonly isFormula: boolean;
  readonly isInitialHold?: true;
  readonly evaluation?: {
    readonly error?: Error;
    readonly refusedValuePath?: string;
  };
}
