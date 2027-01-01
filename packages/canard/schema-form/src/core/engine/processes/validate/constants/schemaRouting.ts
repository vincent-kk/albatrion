/** Schema step argument mode for keywords taking no segment after the keyword. */
export const SCHEMA_STEP_ARGUMENT_NONE = 'none';

/** Schema step argument mode for keywords indexed by a property-like name. */
export const SCHEMA_STEP_ARGUMENT_NAME = 'name';

/** Schema step argument mode for keywords indexed by a decimal array position. */
export const SCHEMA_STEP_ARGUMENT_INDEX = 'index';

/** Failing keyword label emitted by validators for boolean `false` schemas. */
export const FALSE_SCHEMA_KEYWORD = 'false schema';

/** A fragment location that ends in a union branch: the location of the union and the decimal index. */
export const UNION_BRANCH_LOCATION = /^(.*)\/(?:oneOf|anyOf)\/(\d+)$/;

/** Discriminant kind for a resolved `StepChild` subschema result. */
export const STEP_CHILD_KIND_CHILD = 'child';

/** Discriminant kind for a `ReadingWalk` that reached the failing keyword. */
export const READING_WALK_KIND_WALKED = 'walked';

/** Branch activity verdict confirming every evaluated reading lies on an inactive branch. */
export const BRANCH_ACTIVITY_OFF = 'off';

/** Branch activity verdict when branch selection cannot be proven inactive. */
export const BRANCH_ACTIVITY_UNKNOWN = 'unknown';
