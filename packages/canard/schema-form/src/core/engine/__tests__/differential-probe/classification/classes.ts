/** Observations that follow a deliberate change in the model contract. */
export const deliberateClasses = [
  'attach-fires',
  'batch-is-fold',
  'budget',
  'container-default-fills-rest',
  'counts',
  'default-order',
  'departure-resolver-wins',
  'derived-per-solve',
  'handler-write-refused',
  'layer-rank',
  'load-protects-initial-values',
  'middle-only-source-restoration',
  'one-read-rule',
  'rules-after-defaults',
  'throw-changes-nothing',
  'union-view',
  'whole-write-keeps-hidden',
  'write-creates-null-ancestor',
] as const;

/** Findings about today's engine with an independent executable witness. */
export const engineDefectClasses = [
  'handler-mutates-shared-input',
  'recursive-reference-admission',
  'tuple-omits-declared-position',
] as const;

/** All classes that a comparable observation can inhabit. */
export type DifferenceClass =
  | (typeof deliberateClasses)[number]
  | (typeof engineDefectClasses)[number]
  | 'unregistered';
