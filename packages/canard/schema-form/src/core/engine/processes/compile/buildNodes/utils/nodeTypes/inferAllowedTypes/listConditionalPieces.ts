import { isArray } from '@winglet/common-utils/filter';

import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { AnalysisContext } from '../../../../types/analysis';
import { isConditionalPiece } from '../../references/collectStaticSchemas/isConditionalPiece';

/** The keywords whose members can have a condition. */
const PIECE_KEYWORDS = [
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_ANY_OF,
] as const;

/** The keywords an `if` chooses between. */
const OUTCOME_KEYWORDS = [
  SCHEMA_KEYWORD_THEN,
  SCHEMA_KEYWORD_ELSE,
] as const;

/** A schema with its authored location. */
interface LocatedSchema {
  /** The authored schema. */
  readonly schema: BlueprintSchema;
  /** Its pointer in the document of the form. */
  readonly schemaPath: string;
}

/** A piece with the location of the part that states it. */
interface ConditionalPiece extends LocatedSchema {
  /** The pointer of the part that states the piece. */
  readonly holderPath: string;
}

/**
 * List the pieces that a condition, a tag or an `if` chooses directly inside a conjunction.
 * @param context - Resolves the references and knows the branches a tag chooses.
 * @param parts - The conjunction (`collectStaticSchemas`).
 * @returns The pieces in the order of the parts: of `allOf`, `oneOf` and `anyOf`, then `then` and `else`.
 */
export const listConditionalPieces = (
  context: AnalysisContext,
  parts: readonly LocatedSchema[],
): ConditionalPiece[] =>
  parts.flatMap(({ schema, schemaPath }) => {
    if (typeof schema === 'boolean') return [];
    const members = PIECE_KEYWORDS.flatMap((keyword) => {
      const members = schema[keyword];
      if (!isArray(members)) return [];
      return members.flatMap((member, index) => {
        const path = appendSegment(appendSegment(schemaPath, keyword), index);
        const isChosen =
          isConditionalPiece(context, member, path) ||
          context.discriminatorBranches?.has(path);
        return isChosen ? [{ schema: member, schemaPath: path, holderPath: schemaPath }] : [];
      });
    });
    const outcomes =
      schema.if === undefined
        ? []
        : OUTCOME_KEYWORDS.flatMap((keyword) => {
            const outcome = schema[keyword];
            return outcome === undefined
              ? []
              : [{ schema: outcome, schemaPath: appendSegment(schemaPath, keyword), holderPath: schemaPath }];
          });
    return [...members, ...outcomes];
  });
