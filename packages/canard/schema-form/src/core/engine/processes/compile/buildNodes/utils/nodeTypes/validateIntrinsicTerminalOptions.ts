import { isPlainObject } from '@winglet/common-utils/filter';

import { NODE_TYPE_VIRTUAL } from '@/schema-form/constants/fieldNodeTypes';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { FormErrorCode } from '../../../../../../../errors';
import { hasBranchLayout } from '../../../../../foundations/utils/nodeIdentity/hasBranchLayout';
import type { AnalysisContext } from '../../../types/analysis';
import {
  type BlueprintNodeKind,
  type PropertyDeclaration,
  belongsToShape,
} from '../../../../../structures/blueprint';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';

/**
 * Reject explicit strategy options incompatible with a row's intrinsic behavior.
 * @param context - Authored diagnostic consumer
 * @param kind - Dispatch kind of the constructed row
 * @param declarations - All declarations at this authored address
 * @param bindsUnionChildren - Whether this union row admits authored container routes
 * @throws SchemaFormError when an applicable option contradicts the intrinsic behavior
 */
export function validateIntrinsicTerminalOptions(
  context: AnalysisContext,
  kind: BlueprintNodeKind,
  declarations: readonly PropertyDeclaration[],
  bindsUnionChildren = false,
): void {
  if (hasBranchLayout(kind, bindsUnionChildren)) return;
  const terminal = kind !== NODE_TYPE_VIRTUAL;
  const shapes = declarations.filter(
    ({ role }) => role === DECLARATION_ROLE_DECLARATION,
  );
  // One that several ways can bring counts for each of them.
  const hasSoleShape = shapes.length === 1 && !shapes[0].isMovable;
  for (const declaration of declarations) {
    if (
      declaration.isValidationOnly ||
      (declaration.context !== DECLARATION_CONTEXT_CONJUNCTION &&
        !(hasSoleShape && belongsToShape(declaration)))
    )
      continue;
    const options = readSchemaObject(declaration.schema).options;
    const value = isPlainObject(options) ? options.terminal : undefined;
    if (value !== undefined && value !== terminal)
      throwBlueprintError(
        FormErrorCode.TerminalOptionUnsupported,
        declaration.schemaPath,
        { type: kind, value },
        context.options,
      );
  }
}
