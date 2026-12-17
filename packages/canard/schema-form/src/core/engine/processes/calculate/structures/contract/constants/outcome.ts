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

/** Operation report kind for runtime evaluation failures in expressions, guards, handlers, or resolvers. */
export const OPERATION_REPORT_FAILURE = 'failure';

/** Operation report kind for settlement iteration or lineage budget exhaustion. */
export const OPERATION_REPORT_BUDGET = 'budget';

/** Operation report kind for conflicting type declarations on a gated field. */
export const OPERATION_REPORT_TYPE_CONFLICT = 'typeConflict';

/** Operation report kind for missing injection target addresses. */
export const OPERATION_REPORT_INJECT_TARGET = 'injectTarget';

/** Operation report kind for invalid virtual field tuple lengths during injection writes. */
export const OPERATION_REPORT_VIRTUAL_VALUES = 'virtualValues';

/** Operation report kind for refused cyclic or non-JSON input values. */
export const OPERATION_REPORT_VALUE_REFUSED = 'valueRefused';

/** Operation report kind for writes refused inside inactive resolvers or handlers. */
export const OPERATION_REPORT_WRITE_REFUSED = 'writeRefused';

/** Operation report kind for recursive shape expansion that exceeds settlement depth limits. */
export const OPERATION_REPORT_RECURSIVE_SHAPE = 'recursiveShape';

/** Failure report subject identifying a guard condition failure. */
export const FAILURE_SUBJECT_GUARD = 'guard';

/** Failure report subject identifying a `controls.injectTo` handler failure. */
export const FAILURE_SUBJECT_HANDLER = 'handler';

/** Failure report subject identifying an inactive value resolver failure. */
export const FAILURE_SUBJECT_RESOLVER = 'resolver';

/** Settlement budget phase during layout proposal materialization. */
export const BUDGET_PHASE_MATERIALIZE = 'materialize';

/** Settlement budget exhaustion cause indicating an evaluation cycle exceeded `LOOP_BUDGET`. */
export const BUDGET_CAUSE_LOOP = 'loop';

/** Misfit notice origin identifying a direct caller write. */
export const MISFIT_ORIGIN_WRITE = 'write';
