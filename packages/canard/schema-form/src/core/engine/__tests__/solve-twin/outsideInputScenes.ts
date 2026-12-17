/** A test whose authored function reads a variable outside the Solve's inputs. */
export interface OutsideInputScene {
  /** Test file, relative to the package root. */
  readonly file: string;
  /** One-based line where the outside variable is read. */
  readonly line: number;
  /** Text that line must contain; the Solve twin refuses to load when it does not. */
  readonly text: string;
  /** The variable and why it lies outside the model's inputs. */
  readonly clause: string;
}

/**
 * The only tests whose differences the Solve twin files as `outside-input` instead of `candidate`:
 * a deterministic authored function whose answer changes with a test variable that no source,
 * memory, schema or context write carries, so a kept decision whose consumed facts agree may differ
 * from a cold one. Nothing else belongs here.
 */
export const OUTSIDE_INPUT_SCENES: readonly OutsideInputScene[] = [
  {
    file: 'src/core/engine/processes/calculate/__tests__/settle.pending-exit-key.test.ts',
    line: 111,
    text: 'return !armed;',
    clause: 'the context gate reads the test variable `armed`, set after the load without an operation',
  },
  {
    file: 'src/core/engine/processes/calculate/__tests__/settle.write-failures-and-deliveries.test.ts',
    line: 163,
    text: 'return !armed;',
    clause: 'the context gate reads the test variable `armed`, set after the load without an operation',
  },
];
