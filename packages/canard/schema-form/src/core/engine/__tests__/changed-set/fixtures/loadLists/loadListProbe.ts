/** One recorded operation on a published load list or on the view member that holds it. */
export interface LoadListRead {
  /** `loadTypes` or `loadStrategies`. */
  readonly list: string;
  /** Map method, `size`, `iterator`, `view member` or `handed to createProtectionTypeReader`. */
  readonly operation: string;
  /** `file:line` of the nearest caller outside this probe, under `src/core/engine/`. */
  readonly caller: string;
  /** `file:line` of the caller's own caller, for a read made inside a shared helper. */
  readonly via: string;
}

/** Map entries the merge wrote in one Solve, counted by `Map.prototype.set` calls on each list. */
export interface LoadListWrites {
  readonly loadTypes: number;
  readonly loadStrategies: number;
}

/** Listeners of the load-list probe of one test worker. */
export const loadListProbe: {
  /** Receives every operation made on a published list after the merge returned it. */
  onRead?: (read: LoadListRead) => void;
  /** Receives the entries the merge wrote, once per Solve that has the lists. */
  onWrites?: (writes: LoadListWrites) => void;
} = {};

const PROBE_FILES = ['/fixtures/loadLists/', 'node:', 'node_modules'];

/**
 * Read the two nearest engine frames below the probe from the current stack.
 * @returns The caller and its own caller as `path:line`, relative to `src/core/engine/`
 */
export function readCallers(): { caller: string; via: string } {
  const frames = (new Error().stack ?? '')
    .split('\n')
    .slice(1)
    .map((line) => /(\/[^\s()]+\.tsx?):(\d+):\d+/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .filter(([path]) => !PROBE_FILES.some((part) => path.includes(part)))
    .map(([, path, line]) => `${path.replace(/^.*\/src\/core\/engine\//, '')}:${line}`);
  return { caller: frames[0] ?? 'unknown', via: frames[1] ?? 'unknown' };
}

/** A published load list that reports every operation made on it after construction. */
export class RecordingMap<Key, Value> extends Map<Key, Value> {
  /** Undefined while the base constructor copies the entries, so the copy is not recorded. */
  private readonly list: string | undefined;

  /**
   * @param entries - The list the merge returned
   * @param list - `loadTypes` or `loadStrategies`
   */
  constructor(entries: ReadonlyMap<Key, Value>, list: string) {
    super(entries);
    this.list = list;
  }

  private record(operation: string): void {
    if (this.list === undefined) return;
    loadListProbe.onRead?.({ list: this.list, operation, ...readCallers() });
  }

  override get(key: Key): Value | undefined {
    this.record('get');
    return super.get(key);
  }

  override has(key: Key): boolean {
    this.record('has');
    return super.has(key);
  }

  override get size(): number {
    this.record('size');
    return super.size;
  }

  override keys(): MapIterator<Key> {
    this.record('keys');
    return super.keys();
  }

  override values(): MapIterator<Value> {
    this.record('values');
    return super.values();
  }

  override entries(): MapIterator<[Key, Value]> {
    this.record('entries');
    return super.entries();
  }

  override forEach(
    callback: (value: Value, key: Key, map: Map<Key, Value>) => void,
    thisArg?: unknown,
  ): void {
    this.record('forEach');
    super.forEach(callback, thisArg);
  }

  override [Symbol.iterator](): MapIterator<[Key, Value]> {
    this.record('iterator');
    return super.entries();
  }

  override set(key: Key, value: Value): this {
    this.record('set');
    return super.set(key, value);
  }

  override delete(key: Key): boolean {
    this.record('delete');
    return super.delete(key);
  }

  override clear(): void {
    this.record('clear');
    super.clear();
  }
}
