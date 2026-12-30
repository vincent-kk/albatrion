import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { writeConditionsAsIf } from './model-answers/writeConditionsAsIf';

/**
 * What a handler writes to one target: a value, the observed number plus `add`, the object or array `give`, the observed value
 * itself (`seen`), or nothing.
 */
type HandlerWrite =
  | number
  | string
  | { readonly add: number }
  | { readonly give: object }
  | { readonly seen: 1 }
  | { readonly clear: 1 };
/** The settled form after one input. */
interface AnswerReading {
  /** Own value of every live field by address: `{}` for an object, `[2]` for an array of two, `"~"` for none. */
  readonly own: Readonly<Record<string, unknown>>;
  /** The whole form value, undeclared keys included. */
  readonly output: unknown;
}
/** A random form of `tools/model-scenes/answers.jsonl` with the model's answers. */
export interface ModelAnswer {
  /** The seed of a random form, or the title of a form written for one rule. */
  readonly name: number | string;
  readonly schema: Record<string, unknown>;
  /** The authored if/else when the model answered its equivalent pair of active fragments. */
  readonly engineSchema?: Record<string, unknown>;
  /** The handlers of `engineSchema`, whose pointers lead through its `then` and `else`; `inject` where they are the same. */
  readonly engineInject?: ModelAnswer['inject'];
  readonly initial: unknown;
  /** Initial expression context, replaced by each context step. */
  readonly context?: Readonly<Record<string, unknown>>;
  readonly steps: readonly Record<string, unknown>[];
  /** The load, then every step. */
  readonly reads: readonly AnswerReading[];
  /**
   * The inputs the model does not settle, the load being 0. The form takes none of them, so their reading repeats the
   * one before; a load that does not settle leaves no value and has no steps.
   */
  readonly discarded?: readonly number[];
  /**
   * The inputs after which the form reports a handler's entry without a place, the load being 0: a name that leads nowhere or
   * a position its list does not have. The model answers values only, so the generator of the form tells this by folding the
   * entries over plain data (`tools/model-scenes/lacks-place.mjs`); a form without the list is compared by its values alone.
   */
  readonly missing?: readonly number[];
  /**
   * Handlers by schema pointer: the first row that has no `when` or whose `when` is the observed value applies. An empty
   * text as `when` stands for a value that is no number.
   */
  readonly inject?: Readonly<
    Record<
      string,
      readonly {
        readonly when?: number | string | boolean | null;
        readonly write: Readonly<Record<string, HandlerWrite>>;
      }[]
    >
  >;
}

/**
 * Forms of these names check an `if`. The model has no validator and answers no `if`, but it answers the same condition
 * written as `active`, and every condition reads the same form. So the table holds the `active` the model answered, and
 * the engine gets the condition as an `if` of the same meaning (`createAnswerSchema`).
 */
const IF_READING = 'if-reading/';

/** The folder of both answer tables. `compare.mts` loads this module as well, where `__dirname` is not defined. */
const TABLES = fileURLToPath(
  new URL('../../../../../tools/model-scenes', import.meta.url),
);

/**
 * Read every answered form, as the model was asked about it.
 * @param path - A file of answers, or a folder, whose files are read in the order of their names.
 * @returns The forms, in the order of the lines.
 */
export const readModelAnswers = (
  path = resolve(TABLES, 'answers.jsonl'),
): ModelAnswer[] =>
  listAnswerFiles(path).flatMap((file) =>
    readFileSync(file, 'utf8')
      .trimEnd()
      .split('\n')
      .map((line) => JSON.parse(line)),
  );

/** List the files of answers a path stands for. */
const listAnswerFiles = (path: string): string[] =>
  statSync(path).isDirectory()
    ? readdirSync(path)
        .filter((name) => name.endsWith('.jsonl'))
        .sort()
        .map((name) => resolve(path, name))
    : [path];

/** The boundary table: the forms aimed at the edges of a rule, one file for each origin (`boundaryTable.test.ts`). */
export const BOUNDARY_TABLE = resolve(TABLES, 'boundary-answers');

/**
 * Read the forms of the boundary table.
 * @param origin - The first part of their names; left out, all origins are read.
 * @throws When the table has no such origin.
 */
export const readBoundaryAnswers = (origin?: string): ModelAnswer[] =>
  readModelAnswers(
    origin === undefined
      ? BOUNDARY_TABLE
      : resolve(BOUNDARY_TABLE, `${origin}.jsonl`),
  );

/** The form whose opening fails with an error that is no refusal, a defect of KNOWN-DEFECTS.md (step 03). */
export const FAILS_TO_OPEN = 'terminals 53';

/** Read the answered forms that open or are refused by name. The judge of the answers pins the one that is neither. */
export const readOpeningAnswers = (): ModelAnswer[] =>
  readModelAnswers().filter(({ name }) => name !== FAILS_TO_OPEN);

/**
 * Create the engine's schema from the authored conditional or the schema the model read.
 * Handler tables become functions and conditions under `if-reading/` become `if`.
 */
export function createAnswerSchema({
  name,
  schema,
  engineSchema = schema,
  inject = {},
  engineInject = inject,
}: ModelAnswer): Record<string, unknown> {
  const document = structuredClone(engineSchema);
  for (const [pointer, rows] of Object.entries(engineInject)) {
    const target = pointer
      .split('/')
      .slice(1)
      .reduce<any>((value, name) => value[name], document);
    target.controls = {
      ...target.controls,
      inject: (value: unknown) => {
        const row = rows.find(
          ({ when }) =>
            when === undefined ||
            (when === '' ? typeof value !== 'number' : when === value),
        );
        return (
          row &&
          Object.fromEntries(
            Object.entries(row.write).map(([path, write]) => [
              path,
              readWrite(write, value),
            ]),
          )
        );
      },
    };
  }
  // After the handlers: their pointers lead through the fragments the model read, which an `if` moves below its `then`.
  return String(name).startsWith(IF_READING)
    ? writeConditionsAsIf(document)
    : document;
}

/** Read one written value for an observed one. */
function readWrite(write: HandlerWrite, value: unknown): unknown {
  if (typeof write !== 'object') return write;
  if ('clear' in write) return undefined;
  if ('give' in write) return structuredClone(write.give);
  if ('seen' in write) return value;
  return typeof value === 'number' ? value + write.add : undefined;
}
