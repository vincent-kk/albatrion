import { resolvePointer } from '@/schema-form/helpers/jsonPointer';

/**
 * Resolve an authored expression path against its current data host.
 * @param hostPath - Absolute JSON Pointer host of the bound gate
 * @param dependency - Relative, absolute, root, or context token
 * @returns Absolute pointer, `@` for context, or undefined above the root
 */
export const resolveDependencyPath = (
  hostPath: string,
  dependency: string,
): string | undefined => {
  return resolvePointer(hostPath, dependency, 'absent');
};
