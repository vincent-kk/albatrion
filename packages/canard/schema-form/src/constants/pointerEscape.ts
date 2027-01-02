/** Percent-encoding prefix used to detect URI-encoded segments in fragment pointers. */
export const PERCENT_ESCAPE_PREFIX = '%';

/** RFC 6901 tilde escape prefix (`~0` and `~1`) used in pointer segments. */
export const TILDE_ESCAPE_PREFIX = '~';

/** Percent-escaped pointer segment representing a literal `*` property name. */
export const ESCAPED_WILDCARD_SEGMENT = '%2A';

/** Percent-escaped pointer segment representing a literal `.` property name. */
export const ESCAPED_CURRENT_SEGMENT = '%2E';

/** Percent-escaped pointer segment representing a literal `..` property name. */
export const ESCAPED_PARENT_SEGMENT = '%2E%2E';

/** Percent-escaped pointer segment representing a literal `@` property name. */
export const ESCAPED_CONTEXT_SEGMENT = '%40';
