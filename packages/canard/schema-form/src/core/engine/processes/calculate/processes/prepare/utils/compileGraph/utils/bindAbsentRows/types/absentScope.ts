import type { AbsentSite } from '../../../../../../../structures/contract/types/calculator';
import type { ReadInput } from '../../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../../types/compileUnit';

/** Tells the facts of a field from what the reader of a list reads. */
export type SelectSite = (facts: readonly unknown[]) => AbsentSite;

/** What a template asks its place: one of its questions, or an argument by its distance from the root of the template. */
export type OutsideNeed =
  | { readonly question: number }
  | { readonly argument: ReadInput; readonly depth: number };

/** What the place gave for one need: a reader, or undefined for something of a row that is not there. */
export interface MetNeed {
  readonly need: OutsideNeed;
  readonly given: unknown;
}

/** A row of a template at every place that gives it the same. */
interface KnownRow {
  readonly needs: readonly MetNeed[];
  readonly select: SelectSite;
}

/** What the rows below one list share, so that many ways to one definition cost one selection of it. */
export interface AbsentScope {
  /** The rows bound below the list. */
  readonly rows: Map<CompileUnit, KnownRow[]>;
  /** The rows of templates that ask nothing of their place, for every list of the form. */
  readonly constants: Map<CompileUnit, SelectSite>;
  /** Whether each template can come back to itself, for those asked so far in the form. */
  readonly returns: Map<CompileUnit, boolean>;
}
