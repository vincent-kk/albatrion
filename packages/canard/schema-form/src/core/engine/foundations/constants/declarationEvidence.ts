/** Non-enumerable declaration property recording whether the declaration originates in a fragment. */
export const EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT = 'isDeclaredInFragment';

/** Non-enumerable declaration property recording that a fragment belongs to the shape that holds it. */
export const EVIDENCE_KEY_IS_SHAPE_PART = 'isShapePart';

/** Non-enumerable declaration property storing the open alternatives that a declaration states. */
export const EVIDENCE_KEY_ALTERNATIVES = 'alternatives';

/** Non-enumerable declaration property storing the open alternatives around a piece that a condition chooses. */
export const EVIDENCE_KEY_WITHIN = 'within';

/** Non-enumerable declaration property storing what an open alternative says about types. */
export const EVIDENCE_KEY_OPENS = 'opens';

/** Non-enumerable declaration property storing the ways to a declaration that lead through an open alternative. */
export const EVIDENCE_KEY_BRANCH = 'branch';

/** Non-enumerable declaration property storing the last `$ref` of a chain that the declaration's own one begins. */
export const EVIDENCE_KEY_LAST_REFERENCE = 'lastReference';

/** Non-enumerable declaration property storing the declaration's own JSON Schema types. */
export const EVIDENCE_KEY_OWN_TYPES = 'ownTypes';

/** Non-enumerable declaration property recording that a type hides the rows or names it writes as long as the field shows. */
export const EVIDENCE_KEY_IS_ALWAYS_HIDDEN = 'isAlwaysHidden';

/** Non-enumerable declaration property storing the declaration's node strategy vote. */
export const EVIDENCE_KEY_STRATEGY_VOTE = 'strategyVote';

/** Discriminator branch unreachable reason indicating incompatible branch tag kinds. */
export const DISCRIMINATOR_UNREACHABLE_KIND = 'kind';
