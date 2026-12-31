type Step = (...parameters: unknown[]) => unknown;
/** Methods that go over a list to search or to compare. */
const METHODS = ['includes', 'indexOf', 'some', 'every', 'find'] as const;

/** What else goes over a list. */
type Method = (typeof METHODS)[number] | 'map' | 'flatMap' | 'filter';

/**
 * Count the elements that searches through lists look at while something runs. It replaces the methods of all arrays and puts
 * them back, also when the run throws; the run has to be synchronous.
 * @param run - What is measured.
 * @param methods - The methods whose steps count.
 * @param limit - The run is stopped with an error behind so many steps, because one that doubles with every level would not end.
 */
export function countListSteps(
  run: () => void,
  methods: readonly Method[] = METHODS,
  limit = Infinity,
): number {
  const originals = methods.map(
    (name) => [name, Array.prototype[name]] as const,
  );
  const install = (name: string, value: unknown) =>
    Object.defineProperty(Array.prototype, name, {
      value,
      configurable: true,
      writable: true,
    });
  let steps = 0;
  for (const [name, original] of originals)
    install(name, function (this: unknown[], sought: unknown, ...rest: unknown[]) {
      if (typeof sought !== 'function') {
        steps += this.length;
        return Reflect.apply(original, this, [sought, ...rest]);
      }
      const visit: Step = (...parameters) => {
        if (++steps > limit) throw new Error(`more than ${limit} steps`);
        return Reflect.apply(sought, rest[0], parameters);
      };
      return Reflect.apply(original, this, [visit]);
    });
  try {
    run();
  } finally {
    for (const [name, original] of originals) install(name, original);
  }
  return steps;
}
