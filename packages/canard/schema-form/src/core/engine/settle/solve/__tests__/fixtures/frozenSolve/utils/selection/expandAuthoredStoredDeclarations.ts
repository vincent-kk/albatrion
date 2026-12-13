import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import { OutsideReferenceError } from '../../../../../../../__tests__/step-reference/OutsideReferenceError';
import { append } from '../../../../../../../__tests__/step-reference/append';
import type { localReferences } from '../../../../../../../__tests__/step-reference/compileSchema/localReferences';
import type { AuthoredStoredDeclaration } from './authoredStoredDeclaration';

/**
 * List schemas contributing at one data address, regardless of branch selection.
 * @param initial - Authored declarations reaching that address.
 * @param resolve - Independent resolver scoped to the authored document.
 * @returns Same-address declarations with their field or fragment role preserved.
 */
export function expandAuthoredStoredDeclarations(
  initial: readonly AuthoredStoredDeclaration[],
  resolve: ReturnType<typeof localReferences>,
): AuthoredStoredDeclaration[] {
  const pending = [...initial];
  const seen = new Set<string>();
  const declarations: AuthoredStoredDeclaration[] = [];
  for (const entry of pending) {
    const { schema, path, isFragment } = entry;
    const key = JSON.stringify([path, isFragment]);
    if (seen.has(key)) continue;
    seen.add(key);
    declarations.push(entry);
    if (typeof schema.$ref === 'string') {
      try {
        const resolved = resolve(schema.$ref, path);
        pending.push({
          schema: resolved.schema,
          path: resolved.schemaPath,
          isFragment,
        });
      } catch (error) {
        if (!(error instanceof OutsideReferenceError)) throw error;
      }
    }
    for (const name of ['allOf', 'anyOf', 'oneOf']) {
      const group = schema[name];
      if (isArray(group))
        for (const [position, candidate] of group.entries())
          if (isPlainObject(candidate))
            pending.push({
              schema: candidate,
              path: append(append(path, name), String(position)),
              isFragment: true,
            });
    }
    for (const name of ['then', 'else']) {
      const candidate = schema[name];
      if (isPlainObject(candidate))
        pending.push({
          schema: candidate,
          path: append(path, name),
          isFragment: true,
        });
    }
  }
  return declarations;
}
