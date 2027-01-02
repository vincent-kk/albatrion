import { isPlainObject } from '@winglet/common-utils/filter';

import {
  NODE_STRATEGY_BRANCH,
  NODE_STRATEGY_TERMINAL,
} from '@/schema-form/constants/fieldNodeStrategies';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';
import {
  EVIDENCE_KEY_STRATEGY_VOTE,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import type { AnalysisContext } from '../../../types/analysis';
import type {
  PropertyDeclaration,
  SchemaTypeName,
} from '../../../../../structures/blueprint';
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
  const options = readSchemaObject(declaration.schema).options;
  const explicit = isPlainObject(options) ? options.terminal : undefined;
  const kinds = declaration.ownTypes ?? allowed;
  // One without a container says so for the containers that other declarations give the address.
  if (explicit !== true && !kinds.includes(SCHEMA_TYPE_OBJECT) && !kinds.includes(SCHEMA_TYPE_ARRAY)) return;
  const renderer = readDeclarationTerminalVerdict(context, declaration);
  const vote =
    explicit === false
      ? NODE_STRATEGY_BRANCH
      : explicit === true || renderer === true
        ? NODE_STRATEGY_TERMINAL
        : undefined;
  if (vote !== undefined)
    Object.defineProperty(declaration, EVIDENCE_KEY_STRATEGY_VOTE, {
      value: vote,
    });
}
