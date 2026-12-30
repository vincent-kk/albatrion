import { map as mapArray } from '@winglet/common-utils/array';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import type { Optional } from '@aileron/declare';

import { BIT_MASK_NONE } from '@/schema-form/constants/bitmask';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import {
  UNDETERMINED_SLOT_TYPE_GUIDANCE,
} from '@/schema-form/core/engine/processes/compile/buildNodes/constants/typeInferenceGuidance';
import {
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ONE_OF,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { FormErrorCode } from '../../../../../../../errors';
import {
  TYPE_MASK,
  foldAllowedTypes,
} from '../../../../../foundations/utils/nodeIdentity/foldAllowedTypes';
import { unionAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/unionAllowedTypes';
import type { AnalysisContext } from '../../../types/analysis';
import type {
  BlueprintSchema,
  SchemaTypeName,
} from '../../../../../structures/blueprint';
import { intersectAllowedTypes } from '../../../../../foundations/utils/nodeIdentity/intersectAllowedTypes';
import { readAllowedTypes } from '../../../utils/allowedTypes/readAllowedTypes';
import { throwBlueprintError } from '../../../utils/diagnostics/throwBlueprintError';
import { collectStaticSchemas } from '../references/collectStaticSchemas';
import { isConditionalPiece } from '../references/collectStaticSchemas/isConditionalPiece';
import { describesRoot } from './inferAllowedTypes/describesRoot';
import { listConditionalPieces } from './inferAllowedTypes/listConditionalPieces';
import { type UnusableLiteral, inferLiteralTypes } from './inferLiteralTypes';
import { inferStructureTypes } from './inferStructureTypes';

/** The keywords whose branches are examined, in the order they are examined. */
const BRANCH_KEYWORDS = [SCHEMA_KEYWORD_ONE_OF, SCHEMA_KEYWORD_ANY_OF] as const;

/** Container kinds, which cannot share a node with any other kind. */
const CONTAINER_KIND_MASK = TYPE_MASK.object | TYPE_MASK.array;

/** What one inference has found for the branches below its slot. */
interface InferredBranches {
  /** Types by authored location, except where they depend on the way to the branch. */
  readonly types: Map<string, Optional<readonly SchemaTypeName[]>>;
  /** How often a branch was cut because it contains itself, which makes the types above it depend on the way. */
  cuts: number;
  /** Whether a declaration of the slot gives an object or a list, beside which literals tell no kind (`givesContainer`). */
  readonly hasContainer?: boolean;
}

/**
 * Resolve the types of one authored slot without evaluating branch guards: the authored types where it states any, else
 * the types of its ungated `oneOf` and `anyOf` branches, else those its structure or its literals imply. A branch without
 * any takes the types that its pieces with a condition can give it.
 * @param context - Root-local reference resolver and error collector
 * @param schema - Slot declaration, possibly untyped
 * @param schemaPath - Original schema location for diagnostics
 * @param recordUnusable - Optional observer for a pool that supplies no kind
 * @param visiting - Schema locations on this branch-inference path
 * @param isBranch - Preserve top for a branch without type or nested branches
 * @param known - What the slot has found so far, so that a definition two branches refer to is examined once
 * @returns Ordered allowed types, top for an unconstrained overlay, or empty for a cut recursive branch
 */
export const inferAllowedTypes = (
  context: AnalysisContext,
  schema: BlueprintSchema,
  schemaPath: string,
  recordUnusable?: (failure: UnusableLiteral) => void,
  visiting: readonly string[] = EMPTY_ARRAY,
  isBranch = false,
  known: InferredBranches = { types: new Map(), cuts: 0 },
): Optional<readonly SchemaTypeName[]> => {
  if (visiting.includes(schemaPath)) {
    known.cuts++;
    return EMPTY_ARRAY;
  }
  const cycle = isBranch ? { isFound: false } : undefined;
  const parts = collectStaticSchemas(context, schema, schemaPath, cycle);
  const hasBranchCycle = isBranch && cycle?.isFound;
  let hasTypeCycle: boolean;
  if (!hasBranchCycle) {
    hasTypeCycle = false;
    for (let index = 0, count = parts.length; index < count; index++) {
      const part = parts[index];

      if (visiting.includes(part.schemaPath)) {
        hasTypeCycle = true;
        break;
      }
    }
  } else {
    hasTypeCycle = hasBranchCycle;
  }
  if (hasTypeCycle) {
    known.cuts++;
    return EMPTY_ARRAY;
  }
  const stack = [...visiting, ...mapArray(parts, (part) => part.schemaPath)];
  let allowed: Optional<readonly SchemaTypeName[]>;
  for (const part of parts) {
    allowed = intersectAllowedTypes(
      allowed,
      readAllowedTypes(part.schema, part.schemaPath, context.options),
    );
    if (allowed?.length === 0)
      return throwBlueprintError(
        FormErrorCode.AllOfTypeRedefinition,
        part.schemaPath,
        { schema },
        context.options,
      );
  }
  if (allowed) return allowed;
  let inferred: Optional<readonly SchemaTypeName[]>;
  let hasUngatedBranch = false;
  for (const keyword of BRANCH_KEYWORDS) {
    const groups: (readonly SchemaTypeName[])[] = [];
    let hasKeywordBranch = false;
    for (const part of parts) {
      if (typeof part.schema === 'boolean') continue;
      const branches = part.schema[keyword];
      if (!isArray(branches)) continue;
      for (let index = 0, count = branches.length; index < count; index++) {
        if (!(index in branches)) continue;
        const branch = branches[index];

        const path = appendSegment(
          appendSegment(part.schemaPath, keyword),
          index,
        );
        if (
          isConditionalPiece(context, branch, path) ||
          context.discriminatorBranches?.has(path)
        ) {
          continue;
        }
        hasKeywordBranch = true;
        const { cuts } = known;
        const types = known.types.has(path)
          ? known.types.get(path)
          : inferAllowedTypes(
              context,
              branch,
              path,
              recordUnusable,
              stack,
              true,
              known,
            );
        if (cuts === known.cuts) known.types.set(path, types);
        if (!types) {
          void throwBlueprintError(
            FormErrorCode.UnknownJsonSchema,
            path,
            {
              guidance: 'Specify type explicitly for an unconstrained branch.',
            },
            context.options,
          );
          continue;
        }
        if (types.length) groups.push(types);
      }
    }
    if (hasKeywordBranch) {
      hasUngatedBranch = true;
      inferred = intersectAllowedTypes(inferred, unionAllowedTypes(groups));
    }
  }
  if (inferred?.length) {
    const kindMask = foldAllowedTypes(inferred);
    if (
      (kindMask & CONTAINER_KIND_MASK) !== BIT_MASK_NONE &&
      kindMask !== TYPE_MASK.object &&
      kindMask !== TYPE_MASK.array
    )
      return throwBlueprintError(
        FormErrorCode.UnknownJsonSchema,
        schemaPath,
        {
          guidance:
            'Specify type explicitly for object or array branches mixed with another kind.',
        },
        context.options,
      );
    return inferred;
  }
  if (!hasUngatedBranch && !isBranch) {
    if (!describesRoot(schemaPath))
      for (const part of parts) {
        const structural = inferStructureTypes(part.schema);
        if (structural) return structural;
      }
    const literals = known.hasContainer
      ? undefined
      : inferLiteralTypes(parts, schemaPath, recordUnusable);
    if (literals) return literals;
  }
  if (inferred === undefined) {
    if (!visiting.length) return undefined;
    // The node of the slot is fixed before a condition is read, so what one can choose inside a branch counts for it.
    const chosen = listConditionalPieces(context, parts).flatMap((piece) =>
      inferAllowedTypes(
        context,
        piece.schema,
        piece.schemaPath,
        recordUnusable,
        stack,
        false,
        known,
      ) ?? EMPTY_ARRAY,
    );
    return chosen.length ? unionAllowedTypes([chosen]) : undefined;
  }
  return throwBlueprintError(
    FormErrorCode.UnknownJsonSchema,
    schemaPath,
    {
      guidance: UNDETERMINED_SLOT_TYPE_GUIDANCE,
    },
    context.options,
  );
};
