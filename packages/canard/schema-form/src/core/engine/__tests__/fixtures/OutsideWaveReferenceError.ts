/** An operation the wave reference has no counterpart of. */
export class OutsideWaveReferenceError extends Error {
  /**
   * Name the operation.
   * @param operation - What the reference lacks.
   */
  constructor(operation: string) {
    super('Outside the wave reference: ' + operation);
    this.name = 'OutsideWaveReferenceError';
  }
}
