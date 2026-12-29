import type { OccurrenceTable } from './occurrenceTable';

/** What the rules of a field observed last, at the place the field had before its row moved into another template. */
export interface RuleMemory {
  /** The facts of its formula. */
  readonly key: OccurrenceTable['key'][number];
  /** The declaration and the published value of its handler. */
  readonly injectKey: OccurrenceTable['injectKey'][number];
}
