/** Test instrumentation for a mounted engine, scoped to one bundle. */
export interface ReplayProbe {
  /** Named observer reference passed to the bundled code at execution. */
  readonly capture: object;
  /** Decorate a module at its package-relative source path with observations. */
  transform(code: string, path: string): string;
}
