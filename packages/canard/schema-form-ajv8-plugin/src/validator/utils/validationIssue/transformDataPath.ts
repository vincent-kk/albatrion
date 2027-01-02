import type { ErrorObject } from 'ajv';

/**
 * Converts an AJV instance path to the affected value's path.
 * @param error - AJV issue with its original instance pointer.
 * @returns A JSON Pointer, using the missing value's path for `required`.
 */
export const transformDataPath = (error: ErrorObject): string => {
  if (error.keyword === 'required' && typeof error.params.missingProperty === 'string')
    return `${error.instancePath ?? ''}/${error.params.missingProperty.replace(/~/g, '~0').replace(/\//g, '~1')}`;
  return error.instancePath ?? '';
};
