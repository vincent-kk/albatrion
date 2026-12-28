/** Compilation refusal name indicating a virtual group declaration or usage is outside the admitted layout. */
export const REFUSAL_VIRTUAL_GROUP = 'virtualGroup';

/**
 * A condition the facts of the form do not hold. No form is refused by this name: the facts are read from every binding
 * the compiler lays out.
 */
export const REFUSAL_UNBOUND_CONDITION = 'unboundCondition';

/** Compilation refusal name indicating `controls.inject` handlers are unsupported in the current compilation mode. */
export const REFUSAL_CONTROLS_INJECT = 'controls.inject';

/** Compilation refusal name indicating recursive `$ref` edges are unsupported in the current compilation mode. */
export const REFUSAL_RECURSIVE_REFERENCE = 'ref';

/** Compilation refusal name indicating an expression or gate argument could not be resolved to a declared field. */
export const REFUSAL_DEPENDENCY = 'dependency';

/** Compilation refusal name indicating `options.terminal` is unsupported in the current compilation mode. */
export const REFUSAL_OPTIONS_TERMINAL = 'options.terminal';

/** Compilation refusal name indicating a `derived` formula is authored on a container field that cannot accept a calculated value. */
export const REFUSAL_DERIVED_CONTAINER = 'derivedContainer';

/** Compilation refusal name indicating a field resolved to no JSON Schema types. */
export const REFUSAL_NO_TYPE = 'noType';

/** Compilation refusal name indicating a field's active contributions have conflicting types. */
export const REFUSAL_TYPE_CONFLICT = 'typeConflict';
