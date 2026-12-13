/** One call of a context probe function, in call order across the whole test worker. */
export interface FlagCall {
  /** Probe name, one of the functions `createFlagContext` returns. */
  readonly name: string;
  /** The value the expression passed, as JSON (`undefined` when absent). */
  readonly value: string;
}

/** Calls of the scenes' context probes; an observation slices it per Solve. */
export const flagCallLog: FlagCall[] = [];

/** JSON of a read value, with `undefined` spelled out. */
const show = (value: unknown) =>
  value === undefined ? 'undefined' : JSON.stringify(value);

/** Whether a read value counts as present for a flag: not absent, null, empty or false. */
const isPresent = (value: unknown) =>
  value !== undefined && value !== null && value !== '' && value !== false;

/**
 * Context functions the flag reading scenes call from their expressions; each records its call.
 * `f` is a flag returning whether its read is present; `t` is a twin gate that stays active;
 * `lt` is a flag that holds while a number stays below 3; `boom` throws on `"x"`; `off` is a flag that is always false; `chk` throws on
 * an absent value; `big` throws on a positive number; `k` marks order.
 * @param extra - Further context members, such as a value the context form reads
 * @returns The context object to mount or install
 */
export function createFlagContext(
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  const record = (name: string, value: unknown) =>
    flagCallLog.push({ name, value: show(value) });
  return {
    f: (value: unknown) => {
      record('f', value);
      return isPresent(value);
    },
    t: (value: unknown) => {
      record('t', value);
      return true;
    },
    lt: (value: unknown) => {
      record('lt', value);
      return typeof value !== 'number' || value < 3;
    },
    boom: (value: unknown) => {
      record('boom', value);
      if (value === 'x') throw new Error('Flag expression failed');
      return true;
    },
    off: (value: unknown) => {
      record('off', value);
      return false;
    },
    chk: (value: unknown) => {
      record('chk', value);
      if (value === undefined) throw new Error('Check expression failed');
      return true;
    },
    big: (value: unknown) => {
      record('big', value);
      if (typeof value === 'number' && value > 0) throw new Error('Big expression failed');
      return true;
    },
    k: (value: unknown) => {
      record('k', value);
      return true;
    },
    ...extra,
  };
}
