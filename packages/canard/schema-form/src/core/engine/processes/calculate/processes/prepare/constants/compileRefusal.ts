/** Compilation refusal name indicating a dependency or cross-region loop is unsupported in the current mode. */
export const REFUSAL_LOOP = 'loop';

/** Compilation refusal name indicating a virtual group declaration or usage is outside the admitted layout. */
export const REFUSAL_VIRTUAL_GROUP = 'virtualGroup';

/** Compilation refusal name indicating presence gates are unsupported in the current compilation mode. */
export const REFUSAL_GATE = 'gate';

/** Compilation refusal name indicating `controls.injectTo` handlers are unsupported in the current compilation mode. */
export const REFUSAL_CONTROLS_INJECT_TO = 'controls.injectTo';

/** Compilation refusal name indicating recursive `$ref` edges are unsupported in the current compilation mode. */
export const REFUSAL_RECURSIVE_REFERENCE = 'ref';

/** Compilation refusal name indicating an expression or gate argument could not be resolved to a declared field. */
export const REFUSAL_DEPENDENCY = 'dependency';

/** Compilation refusal name indicating `options.omitTrailingEmpty` cannot be applied in the current compilation mode. */
export const REFUSAL_OPTIONS_OMIT_TRAILING_EMPTY = 'options.omitTrailingEmpty';

/** Compilation refusal name indicating `options.omitEmpty` cannot be applied in the current compilation mode. */
export const REFUSAL_OPTIONS_OMIT_EMPTY = 'options.omitEmpty';

/** Compilation refusal name indicating `options.terminal` is unsupported in the current compilation mode. */
export const REFUSAL_OPTIONS_TERMINAL = 'options.terminal';

/** Compilation refusal name indicating a position cell descends into a non-scalar container or unindexed step. */
export const REFUSAL_POSITION_CONTAINER = 'position-container';

/** Compilation refusal name indicating multiple candidate edges share one address without direct gate selection. */
export const REFUSAL_SEVERAL_BINDINGS = 'severalBindings';

/** Compilation refusal name indicating a `default` rule is authored on a container field without reference admission. */
export const REFUSAL_CONTAINER_DEFAULT = 'containerDefault';

/** Compilation refusal name indicating a `derived` formula is authored on a container field without reference admission. */
export const REFUSAL_DERIVED_CONTAINER = 'derivedContainer';

/** Compilation refusal name indicating both `derived` and `default` rules are authored on the same field. */
export const REFUSAL_DERIVED_WITH_DEFAULT = 'derivedWithDefault';

/** Compilation refusal name indicating a field resolved to no JSON Schema types. */
export const REFUSAL_NO_TYPE = 'noType';

/** Compilation refusal name indicating a nullable array requires container-route compilation. */
export const REFUSAL_NULLABLE_ARRAY = 'nullableArray';

/** Compilation refusal name indicating a nullable object requires container-route compilation. */
export const REFUSAL_NULLABLE_OBJECT = 'nullableObject';

/** Compilation refusal name indicating a position cell's dependency reach feeds into an item template. */
export const REFUSAL_POSITION_FEEDS_ITEMS = 'position-feeds-items';

/** Compilation refusal name indicating a field's active contributions have conflicting types. */
export const REFUSAL_TYPE_CONFLICT = 'typeConflict';
