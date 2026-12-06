/** Test instrumentation for a mounted engine, scoped to one bundle. */
export interface ReplayProbe {
  /** Named observer reference passed to the bundled code at execution. */
  readonly capture: object;
  /** Decorate a module at its package-relative source path with observations. */
  transform(code: string, path: string): string;
  /**
   * Set for a probe that changes the engine (a deliberate break) rather than observing it: the handed-out
   * observation pass then runs in this bundle too. Left out, that pass runs in a bundle without the probe, so a
   * counting probe sees only the compared run.
   */
  readonly changesEngine?: true;
}
