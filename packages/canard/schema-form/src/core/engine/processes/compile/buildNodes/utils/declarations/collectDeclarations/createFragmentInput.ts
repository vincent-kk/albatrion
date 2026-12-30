import { createBlueprintGate } from '../../../../../../structures/blueprint';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { MutableFragment, SchemaInput } from '../../../../types/analysis';
import type { BlueprintGate } from '../../../../../../structures/blueprint';
import type { BlueprintSchema } from '../../../../../../structures/blueprint';

/** What a contribution passes on to the fragments it holds. */
interface FragmentOwner {
  /** Its own and inherited gates. */
  readonly gates: readonly BlueprintGate[];
  /** Precedence of its single-valued settings within a reference chain. */
  readonly priority: SchemaInput['referencePriority'];
  /** Its registered fragment. */
  readonly fragment: MutableFragment;
  /** Its `if` schema, which gates `then` and `else`. */
  readonly condition: BlueprintSchema | undefined;
}

/** One fragment as it is authored. */
interface AuthoredFragment {
  /** The fragment's schema. */
  readonly schema: BlueprintSchema;
  /** Its location. */
  readonly schemaPath: string;
  /** Keyword that holds it. */
  readonly keyword: 'allOf' | 'then' | 'else' | 'oneOf' | 'anyOf';
  /** The keyword's place in the authored total order. */
  readonly rank: number;
  /** The fragment's place under the keyword. */
  readonly index: number;
  /** Tag condition of a discriminated branch. */
  readonly discriminator:
    | Extract<BlueprintGate, { kind: 'discriminator' }>['condition']
    | undefined;
}

/**
 * Describe one `allOf`, `then`, `else`, `oneOf` or `anyOf` fragment as a contribution to its owner's slot.
 * @param input - The owner's contribution
 * @param owner - What the owner passes on
 * @param authored - The fragment
 * @returns The contribution. A tag, `then` and `else` choose it, so it takes part in the field whatever stands around it;
 *   its own `active` is the caller's to ask. Any other union branch only declares, and an `allOf` does as its owner. What the
 *   copy of a tag holds only admits values as well.
 */
export const createFragmentInput = (
  input: SchemaInput,
  { gates, priority, fragment, condition }: FragmentOwner,
  {
    schema: child,
    schemaPath: childPath,
    keyword,
    rank,
    index,
    discriminator,
  }: AuthoredFragment,
): SchemaInput => {
  const nestedGates = [...gates];
  if (discriminator)
    nestedGates.push(
      createBlueprintGate({
        kind: CONTROL_KEY.discriminator,
        schemaPath: childPath,
        condition: discriminator,
      }),
    );
  const isConditional = keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE;
  if (isConditional)
    nestedGates.push(
      createBlueprintGate({
        kind: GATE_KIND_IF,
        schemaPath: appendSegment(input.schemaPath, SCHEMA_KEYWORD_IF),
        condition,
        isNegated: keyword === SCHEMA_KEYWORD_ELSE,
      }),
    );
  const branch = keyword === SCHEMA_KEYWORD_ONE_OF || keyword === SCHEMA_KEYWORD_ANY_OF;
  const isChosen = isConditional || discriminator !== undefined;
  const declarationOnly =
    !isChosen && (branch || input.context === DECLARATION_CONTEXT_DECLARATION);
  return {
    schema: child,
    schemaPath: childPath,
    role: DECLARATION_ROLE_OVERLAY,
    gates: nestedGates,
    context: declarationOnly ? DECLARATION_CONTEXT_DECLARATION : DECLARATION_CONTEXT_CONJUNCTION,
    order: [...input.order, rank, keyword === SCHEMA_KEYWORD_ELSE ? 1 : index],
    ...(priority && {
      referencePriority: {
        ...priority,
        rank: [...priority.rank, rank, keyword === SCHEMA_KEYWORD_ELSE ? 1 : index],
        referenceDepths: [...priority.referenceDepths, 0],
      },
    }),
    fragment,
    isFragment: true,
    ...(input.isAdmissionOnly && { isAdmissionOnly: true }),
    ...(keyword === SCHEMA_KEYWORD_ALL_OF && (!input.isFragment || input.isShapePart) && { isShapePart: true }),
  };
};
