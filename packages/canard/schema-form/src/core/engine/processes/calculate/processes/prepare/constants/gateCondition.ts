/** Property key and shape tag identifying an expression-based `GateConditionInput`. */
export const CONDITION_EXPRESSION_KEY = 'expression';

/** Property key identifying a discriminator property-based `GateConditionInput`. */
export const CONDITION_PROPERTY_KEY = 'property';

/** Property key and shape tag identifying a literal boolean `GateConditionInput`. */
export const CONDITION_LITERAL_KEY = 'literal';

/** Property key identifying a condition the place of use answers. */
export const CONDITION_ANSWER_KEY = 'answer';

/** The condition of a gate that stands for all of those around a template (`createAnswerGate`). */
export const PLACE_ANSWER = 'answer';

/** Property key identifying a condition that holds while one of several lists of conditions does. */
export const CONDITION_WAYS_KEY = 'ways';

/** Property key on `ReadInput` indicating the whole form context object is read. */
export const READ_INPUT_CONTEXT_KEY = 'context';

/** Schema path suffix identifying a declaration's own `controls.active` gate. */
export const ACTIVE_CONTROL_SCHEMA_SUFFIX = '/controls/active';
