import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import {
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { MutableFragment, SchemaInput } from '../../../../types/analysis';
import type { BlueprintGate } from '../../../../../../structures/blueprint';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import { createBlueprintGate } from '../../gates/createBlueprintGate';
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
 * @returns The contribution; a union branch without a condition of its own only declares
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
  if (keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE)
    nestedGates.push(
      createBlueprintGate({
        kind: GATE_KIND_IF,
        schemaPath: appendSegment(input.schemaPath, SCHEMA_KEYWORD_IF),
        condition,
        isNegated: keyword === SCHEMA_KEYWORD_ELSE,
      }),
    );
  const branch = keyword === SCHEMA_KEYWORD_ONE_OF || keyword === SCHEMA_KEYWORD_ANY_OF;
  const active = readSchemaObject(child).controls?.active;
  const declarationOnly =
    input.context === DECLARATION_CONTEXT_DECLARATION ||
    (branch && active === undefined && discriminator === undefined);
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
  };
};
