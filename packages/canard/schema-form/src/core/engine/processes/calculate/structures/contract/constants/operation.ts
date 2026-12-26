/** Engine operation kind for loading initial or reset form data. */
export const OPERATION_KIND_LOAD = 'load';

/** Engine operation kind for mutating an array field through a verb. */
export const OPERATION_KIND_ARRAY = 'array';

/** Engine operation kind for updating form-level external context. */
export const OPERATION_KIND_CONTEXT = 'context';

/** Engine operation kind for resetting a field subtree to its default state. */
export const OPERATION_KIND_RESET = 'reset';

/** Engine operation kind for writing a given value to one field. */
export const OPERATION_KIND_WRITE = 'write';

/** Engine operation kind for updating a single field value through an updater function. */
export const OPERATION_KIND_UPDATE = 'update';

/** Load operation scope indicating a full form reset. */
export const LOAD_SCOPE_FORM_RESET = 'formReset';

/** Load operation scope indicating the initial form mount. */
export const LOAD_SCOPE_MOUNT = 'mount';

/** Write origin identifying a user or UI input event rather than a programmatic call. */
export const WRITE_ORIGIN_INPUT = 'input';

/** Write mode merging object keys into the target field instead of replacing the whole value. */
export const WRITE_MODE_MERGE = 'merge';

/** Interaction reset scope targeting the entire form on load or full reset. */
export const INTERACTION_RESET_SCOPE_FORM = 'form';
