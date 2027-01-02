/** Identifies the unsupported keyword or operation outside the modeled subset. */
export class OutsideReferenceError extends Error {
  /**
   * Explain where a form or operation left the supported surface.
   * @param keyword - Unsupported schema keyword, control, or pointer operation.
   */
  constructor(readonly keyword: string) {
    super('Outside the reference: ' + keyword);
    this.name = 'OutsideReferenceError';
  }
}
