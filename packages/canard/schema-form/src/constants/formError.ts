/** Diagnostic severity level for fatal or blocking form errors. */
export const FORM_ERROR_LEVEL_ERROR = 'error';

/** Diagnostic severity level for non-blocking form warnings. */
export const FORM_ERROR_LEVEL_WARNING = 'warning';

/** Error origin tag for diagnostics emitted during initial load, mount, or form reset. */
export const FORM_ERROR_ORIGIN_LOAD = 'load';

/** Error origin tag for diagnostics emitted during value write or batch operations. */
export const FORM_ERROR_ORIGIN_WRITE = 'write';

/** Error origin tag for diagnostics caught while rendering a field or root component. */
export const FORM_ERROR_ORIGIN_RENDER = 'render';

/** Error origin tag for diagnostics emitted during form submission. */
export const FORM_ERROR_ORIGIN_SUBMIT = 'submit';

/** Error origin tag for diagnostics emitted during whole-schema validation. */
export const FORM_ERROR_ORIGIN_VALIDATE = 'validate';
