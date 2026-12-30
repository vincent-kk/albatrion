/** Compilation refusal name indicating a virtual group declaration or usage is outside the admitted layout. */
export const REFUSAL_VIRTUAL_GROUP = 'virtualGroup';

/** Compilation refusal name indicating `options.terminal` is unsupported in the current compilation mode. */
export const REFUSAL_OPTIONS_TERMINAL = 'options.terminal';

/** Compilation refusal name indicating a `derived` formula is authored on a container field that cannot accept a calculated value. */
export const REFUSAL_DERIVED_CONTAINER = 'derivedContainer';

/** Compilation refusal name indicating a field resolved to no JSON Schema types. */
export const REFUSAL_NO_TYPE = 'noType';

/** Compilation refusal name indicating a field can have rows and named children at once, where one node would hold only one of them. */
export const REFUSAL_TWO_CONTAINERS = 'arrayProperties';
