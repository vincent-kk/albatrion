/**
 * The form widths every scale-table test measures: 64, 256 and 1,024 by default. The complete range adds 4,096 and
 * is for a unit's formal measurement only (SCHEMA_FORM_SCALE_RANGE=complete); every 4,096 assertion and pin then runs
 * unchanged. The PR profile keeps its own bounded sweep (SCHEMA_FORM_TEST_PROFILE=pr: 64 and 256).
 */
export const isCompleteScaleRange = process.env.SCHEMA_FORM_SCALE_RANGE === 'complete';

/** Widths of a full sweep in the current range. */
export const scaleWidths: readonly number[] = isCompleteScaleRange ? [64, 256, 1_024, 4_096] : [64, 256, 1_024];
