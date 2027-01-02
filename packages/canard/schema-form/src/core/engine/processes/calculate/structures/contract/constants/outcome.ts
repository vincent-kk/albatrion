/** Settled operation outcome kind produced after propagation completes. */
export const OUTCOME_KIND_SETTLED = 'settled';

/** Outcome boundary indicating the operation produced no committed state changes. */
export const OUTCOME_BOUNDARY_NONE = 'none';

/** Source change attribution tag for writes produced automatically by defaults, derivations, or injections. */
export const SOURCE_ATTRIBUTION_AUTOMATIC = 'automatic';

/** Source change attribution tag for fields directly addressed by the caller operation. */
export const SOURCE_ATTRIBUTION_ADDRESSED = 'addressed';

/** Touch writer tag for writes initiated directly by the external caller. */
export const WRITER_KIND_CALLER = 'caller';

/** Touch writer tag for reactive writes targeting the handler's own owner field. */
export const WRITER_KIND_OWN_REACTION = 'ownReaction';

/** Operation report kind for runtime evaluation failures in expressions, guards, or handlers. */
export const OPERATION_REPORT_FAILURE = 'failure';

/** Operation report kind for an input that exceeded the wave or the structure limit. */
export const OPERATION_REPORT_BUDGET = 'budget';

/** Operation report kind for conflicting type declarations on a gated field. */
export const OPERATION_REPORT_TYPE_CONFLICT = 'typeConflict';

/** Operation report kind for missing injection target addresses. */
export const OPERATION_REPORT_INJECT_TARGET = 'injectTarget';

/** Operation report kind for invalid virtual field tuple lengths during injection writes. */
export const OPERATION_REPORT_VIRTUAL_VALUES = 'virtualValues';

/** Operation report kind for refused cyclic or non-JSON input values. */
export const OPERATION_REPORT_VALUE_REFUSED = 'valueRefused';

/** Operation report kind for writes that a function the form called attempts while the input settles. */
export const OPERATION_REPORT_WRITE_REFUSED = 'writeRefused';

/** Failure report subject identifying a guard condition failure. */
export const FAILURE_SUBJECT_GUARD = 'guard';

/** Failure report subject identifying a `controls.inject` handler failure. */
export const FAILURE_SUBJECT_HANDLER = 'handler';

/** Failure report subject identifying a presentation flag expression (`visible`, `readOnly`, or `disabled`). */
export const FAILURE_SUBJECT_FLAG = 'flag';

/** Budget report phase of an input that did not settle within the wave limit. */
export const BUDGET_PHASE_WAVE = 'wave';

/** Budget report phase of an input that needs more fields or more depth than a form may hold. */
export const BUDGET_PHASE_STRUCTURE = 'structure';

/** Misfit notice origin identifying a direct caller write. */
export const MISFIT_ORIGIN_WRITE = 'write';
