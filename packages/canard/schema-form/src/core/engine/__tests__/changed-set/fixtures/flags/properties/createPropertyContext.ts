/** Names of the probe functions a flag expression of a generated form calls. */
export const FLAG_PROBES: readonly string[] = ['f', 'boom'];

/** Whether a read value counts as present for a flag: not absent, null, empty or false. */
const isPresent = (value: unknown) =>
  value !== undefined && value !== null && value !== '' && value !== false;

/**
 * The context of a generated form: each probe appends `<name> <id>` to `log`. `f` is a flag that
 * holds while its read is present; `boom` is a flag that throws on `"x"`; `t` is a twin gate
 * that stays active. Every call returns a fresh object, so installing one is a context change.
 * @param log - Receives each call in call order
 * @param v - The context member a context flag reads
 * @returns The context object
 */
export function createPropertyContext(log: string[], v: unknown): Record<string, unknown> {
  return {
    f: (id: number, value: unknown) => (log.push(`f ${id}`), isPresent(value)),
    boom: (id: number, value: unknown) => {
      log.push(`boom ${id}`);
      if (value === 'x') throw new Error('Flag expression failed');
      return true;
    },
    t: (id: number) => (log.push(`t ${id}`), true),
    ...(v !== undefined && { v }),
  };
}
