import type { Dictionary } from '@aileron/declare';

/** A normalized validation result; dataPath is a JSON Pointer without a fragment marker. */
export interface ValidationIssue<SourceError = unknown> {
  /**
   * Location of the rejected value, with an empty string for the root. A validator plugin
   * reports a missing `required` property at that property's path, so the field that needs
   * a value shows the issue; other keywords report the instance they were evaluated on. Branch
   * attribution undoes that move; for a `false schema` issue with a `rejectedKey` it reads both
   * this path and this path with the key as the evaluated instance.
   */
  dataPath: string;
  /** Validator keyword that rejected the input. */
  keyword?: string;
  /** Displayable explanation supplied by the validator. */
  message?: string;
  /**
   * Schema location of the failing keyword, using a URI fragment when available, with the
   * keyword as its last segment. A validator may write it relative to a reference it passed
   * through: after the reference string as authored, or from `#` relative to a separately
   * compiled target; the form decodes the location once when it normalizes the issue. The form
   * hides an issue of an unselected `oneOf`/`anyOf` branch only when every reading this
   * location can have, with `dataPath`, places it in schema the form did not select; an issue
   * it cannot attribute with certainty stays visible.
   */
  schemaPath?: string;
  /**
   * Rejected property key whose owning node receives the issue. When a `false schema` under
   * a property rejects that property, the plugins report `dataPath` at its parent and the
   * property here.
   */
  rejectedKey?: string;
  /** Keyword-specific parameters without a prescribed shape. */
  details?: Dictionary<unknown>;
  /** Validator-specific original issue. */
  source?: SourceError;
}
