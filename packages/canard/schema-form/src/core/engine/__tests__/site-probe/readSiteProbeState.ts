/** What the probe counts for one site in one test file. */
export interface SiteCount {
  /** Evaluations of the site. */
  calls: number;
  /** Evaluations whose own answer was "do not use the kept result". */
  falses: number;
  /** Evaluations inside a kept Solve (a call of the instrumented `calculateSolution`). */
  inside: number;
  /** Of `falses`, those inside a kept Solve. */
  insideFalses: number;
  /** Of `falses`, those with nothing kept (`held` or `kept` undefined). */
  absent: number;
  /** Of `falses`, those the force turned into "use the kept result". */
  forced: number;
  /**
   * For each forced answer, the next listed site whose own answer was false before the kept Solve
   * ended (`<site id>`), `none` when no listed site answered false until then, or
   * `outside a Solve` for a forced answer given outside any kept Solve.
   */
  nextFalse: Record<string, number>;
}

/** Mutable state of the site probe for the running test file. */
export interface SiteProbeState {
  /** Counts by site id. */
  readonly sites: Map<string, SiteCount>;
  /** Site ids whose force has not yet met a later false answer. */
  pending: string[];
  /** Nesting depth of kept Solves. */
  depth: number;
  /** Kept Solves entered. */
  solves: number;
  /** Site ids answered as "use the kept result"; `all` forces every site. */
  readonly forced: ReadonlySet<string> | 'all';
}

const STATE_KEY = Symbol.for('schema-form.verification-site-probe');

/**
 * The probe's state, held on `globalThis` so that a module reset inside a test keeps one count.
 * @param reset - Start from empty counts (the setup file does this once per test file)
 * @returns The state; the force set is read from SCHEMA_FORM_SITE_PROBE_FORCE (comma-separated
 *   site ids, or `all`)
 */
export function readSiteProbeState(reset = false): SiteProbeState {
  const holder = globalThis as { [STATE_KEY]?: SiteProbeState };
  if (reset || !holder[STATE_KEY]) {
    const force = (process.env.SCHEMA_FORM_SITE_PROBE_FORCE ?? '').trim();
    holder[STATE_KEY] = {
      sites: new Map(),
      pending: [],
      depth: 0,
      solves: 0,
      forced: force === 'all' ? 'all' : new Set(force.split(',').map((id) => id.trim()).filter(Boolean)),
    };
  }
  return holder[STATE_KEY];
}
