import { isRecord } from '../isRecord';
import type { Schema, Strategy, TerminalVerdict } from '../types';

/**
 * Read a strategy statement from one declaration's authored options and mount input.
 * @param schema - The declaration's own schema, before any merge or inference.
 * @param schemaPath - Authored pointer identifying the declaration within its mount.
 * @param verdict - Mount-scoped detection for a possible container declaration.
 * @returns The declaration's vote, or absence when it abstains.
 */
export function compileTerminal(
  schema: Schema,
  schemaPath: string,
  verdict?: TerminalVerdict,
): Strategy | undefined {
  const detected = verdict?.(schema, schemaPath);
  const option = isRecord(schema.options) ? schema.options.terminal : undefined;
  if (typeof option === 'boolean') return option ? 'terminal' : 'branch';
  return detected === true ? 'terminal' : undefined;
}
