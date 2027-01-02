/** Primary declaration role owning the field shape at its address. */
export const DECLARATION_ROLE_DECLARATION = 'declaration';

/** Overlay declaration role contributing conditional facets or metadata onto a host field. */
export const DECLARATION_ROLE_OVERLAY = 'overlay';

/** Direct declaration context representing the field's own authored declaration. */
export const DECLARATION_CONTEXT_DECLARATION = 'declaration';

/** Conjunction declaration context combined statically across active branches. */
export const DECLARATION_CONTEXT_CONJUNCTION = 'conjunction';

/** Declaration scope targeting the owning node directly. */
export const DECLARATION_SCOPE_NODE = 'node';

/** Declaration scope targeting a fragment subschema rather than a standalone field. */
export const DECLARATION_SCOPE_FRAGMENT = 'fragment';
