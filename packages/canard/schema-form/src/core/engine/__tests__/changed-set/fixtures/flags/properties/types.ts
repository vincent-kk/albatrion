/** One operation of a generated flag form, applied alike to the engine and the reference. */
export type FormOp =
  | { readonly kind: 'write'; readonly path: string; readonly value: unknown }
  | { readonly kind: 'insert'; readonly path: string; readonly index: number; readonly value: unknown }
  | { readonly kind: 'remove'; readonly path: string; readonly index: number }
  | { readonly kind: 'push'; readonly path: string; readonly value: unknown }
  | { readonly kind: 'context'; readonly v: unknown };

/** A flag of a generated form: its probe id and where its results are read. */
export interface FlagSite {
  /** The id the flag passes to its probe, and its twin gate to `t`. */
  readonly id: number;
  /** Source of a pattern every host pointer of the flag matches. */
  readonly hosts: string;
  /** Whether a twin gate beside the flag reads the same addresses (P5). */
  readonly hasTwin: boolean;
}

/** One generated form of the flag property corpus. */
export interface FlagForm {
  /** Unique name: the ordinal and the read kinds of its parts. */
  readonly name: string;
  /** Authored schema. */
  readonly schema: Record<string, unknown>;
  /** Load data. */
  readonly value: Record<string, unknown>;
  /** Operations after the load. */
  readonly ops: readonly FormOp[];
  /** Its flags. */
  readonly flags: readonly FlagSite[];
  /** Ordinals (in `ops`) of the writes to `/u`, which no declaration reads. */
  readonly unrelated: readonly number[];
}
