import { isPlainObject } from '@winglet/common-utils/filter';

import type { AnalysisContext } from '../../../types/analysis';
import type { PropertyDeclaration } from '../../../types/node';
import type { SchemaTypeName } from '../../../types/schema';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { readDeclarationTerminalVerdict } from './readDeclarationTerminalVerdict';

/**
 * Attach the declaration's vote before the declaration is published or copied.
 * @param context - Analysis that owns the renderer verdicts.
 * @param declaration - Fresh contribution with its own authored options.
 * @param allowed - Group types used for a contribution without its own type.
 */
export function recordStrategyVote(
  context: AnalysisContext,
  declaration: PropertyDeclaration,
  allowed: readonly SchemaTypeName[],
): void {
  if (declaration.isAdmissionOnly) return;
  const kinds = declaration.ownTypes ?? allowed;
  if (!kinds.includes('object') && !kinds.includes('array')) return;
  const renderer = readDeclarationTerminalVerdict(context, declaration);
  const options = readSchemaObject(declaration.schema).options;
  const explicit = isPlainObject(options) ? options.terminal : undefined;
  const vote =
    explicit === false
      ? 'branch'
      : explicit === true || renderer === true
        ? 'terminal'
        : undefined;
  if (vote !== undefined)
    Object.defineProperty(declaration, 'strategyVote', {
      value: vote,
    });
}
