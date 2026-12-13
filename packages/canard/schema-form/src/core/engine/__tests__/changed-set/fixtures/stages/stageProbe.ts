/** Records of the stage mocks of one test worker; each list is cleared by its reader. */
export const stageProbe = {
  /** Paths whose empty-item marker the commit installs. */
  emptyItems: [] as string[],
  /** Calls of retainDepartureContainers that pass its first line: written slots, as a count. */
  departureWrites: [] as number[],
  /** Calls of selectDefault that return a candidate: whether a load or an entered instance holds. */
  defaults: [] as {
    readonly path: string;
    readonly hasLoad: boolean;
    readonly hasEntered: boolean;
  }[],
  /** Seeded readers per layout: their count, or `every` when the journals answer "every reader". */
  seeds: [] as (number | 'every')[],
};

/** Empty every list. */
export function clearStageProbe(): void {
  stageProbe.emptyItems.length = 0;
  stageProbe.departureWrites.length = 0;
  stageProbe.defaults.length = 0;
  stageProbe.seeds.length = 0;
}
