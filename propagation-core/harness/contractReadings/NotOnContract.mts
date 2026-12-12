// Unit H3: the harness error of a test reading that the engine contract carries no member for.

/** Thrown when a test reads, for a root on the new engine, a settlement-state field with no contract member. */
export class NotOnContract extends Error {
  /**
   * @param field - The settlement-state field the test helper returns.
   */
  constructor(readonly field: string) {
    super(`NotOnContract(${field})`);
    this.name = 'NotOnContract';
  }
}
