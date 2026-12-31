import type {
  AbsentFields,
  AbsentSite,
} from '../../../../../../../structures/contract/types/calculator';
import type { ReadInput } from '../../../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../../../types/compileUnit';

/** Tells facts from what the reader of a list reads. */
export type Select<Facts> = (facts: readonly unknown[]) => Facts;

/** Tells the facts of a field. */
export type SelectSite = Select<AbsentSite>;

/**
 * What a template asks its place: the answer to one of its questions, or the standing it tells, or an argument as the place reads it.
 * Below another missing row it asks for the outermost one instead, which reads every argument, and its distance from there.
 */
export type OutsideNeed =
  | { readonly question: number }
  | { readonly standing: number }
  | { readonly argument: ReadInput }
  | { readonly distance: number };

/** What the place gave for one need: a reader, or undefined for something of a row that is not there. */
export interface MetNeed {
  /** What the template asked for. */
  readonly need: OutsideNeed;
  /** What it got, compared by identity. */
  readonly given: unknown;
}

/** What a template shows at every place that gives it the same. */
interface KnownContents<Facts> {
  /** Everything the answer depends on. */
  readonly needs: readonly MetNeed[];
  /** Gives the contents to every place that meets the needs. */
  readonly select: Select<Facts>;
}

/** What the templates of one sort show. */
export interface AbsentContents<Facts> {
  /** Those bound below the list. */
  readonly known: Map<CompileUnit, KnownContents<Facts>[]>;
  /** Those that ask nothing of their place, for every list of the form. */
  readonly constants: Map<CompileUnit, Select<Facts>>;
}

/** What the rows below one list share, so that many ways to one definition cost one selection of it. */
export interface AbsentScope {
  /** The rows of the lists. */
  readonly rows: AbsentContents<AbsentSite>;
  /** The fields of the properties that recur. */
  readonly regions: AbsentContents<AbsentFields>;
  /** The fields of each template where it comes back to itself, for those asked so far in the form. */
  readonly written: Map<CompileUnit, AbsentFields>;
  /** Whether each template can come back to itself, for those asked so far in the form. */
  readonly returns: Map<CompileUnit, boolean>;
}
