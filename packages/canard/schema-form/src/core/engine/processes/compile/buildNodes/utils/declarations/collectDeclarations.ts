import { createBlueprintGate } from '../../../../../structures/blueprint';
import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { EVIDENCE_KEY_LAST_REFERENCE } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { isBareReference } from '../../../../../foundations/utils/ranks/isBareReference';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import {
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { AnalysisContext, SchemaInput } from '../../../types/analysis';
import { FRAGMENT_KEYWORDS } from '../../constants/fragmentKeywords';
import { HOLDER_CONDITIONS } from '../../constants/holderConditions';
import type { BlueprintGate } from '../../../../../structures/blueprint';
import type { Slot, SlotEntry, SlotWay } from '../../types/slot';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { statesCondition } from '../../../utils/analyze/statesCondition';
import { isConditionalPiece } from '../references/collectStaticSchemas/isConditionalPiece';
import type { ReferenceTarget } from '../references/resolveReference';
import { readDiscriminatorBranches } from './readDiscriminatorBranches';
import { collectReferenceGates } from './utils/collectReferenceGates';
import { checkAuthored } from './collectDeclarations/checkAuthored';
import { createDeclaration } from './collectDeclarations/createDeclaration';
import { createFragmentInput } from './collectDeclarations/createFragmentInput';
import { nameEntry } from './collectDeclarations/nameEntry';
import { readWay } from './collectDeclarations/readWay';
import { throwCircularFragment } from './collectDeclarations/throwCircularFragment';

/**
 * Collect what an input brings to its address: the declaration, what it refers to and its pieces, in keyword order. A
 * declaration that is there already gains a way, and what it brings is not followed again, so the cost follows the
 * declarations and the references between them and not the number of ways through them.
 * @param context - Construction state owning IDs and fragment tables.
 * @param slot - The declarations of the address so far; gains those of the input.
 * @param input - Authored contribution and its inherited gate context.
 * @param from - The declaration of the address that holds the input or refers to it; absent for an input of the address itself.
 * @param visiting - Authored positions that lead to the input within this address.
 * @param remainingTargets - Stack consumed only by reference overlays whose gates the holder already collected.
 * @returns The declaration of the input.
 * @throws INVALID_CONTROL_SHAPE when a root declaration can turn off the form, CIRCULAR_FRAGMENT when a definition comes back
 *   to this address through fragments and references.
 */
export const collectDeclarations = (
  context: AnalysisContext,
  slot: Slot,
  input: SchemaInput,
  from?: SlotEntry,
  visiting: readonly string[] = EMPTY_ARRAY,
  remainingTargets?: ReferenceTarget[],
): SlotEntry => {
  const { schemaPath } = input;
  if (visiting.includes(schemaPath))
    throwCircularFragment(context, visiting, schemaPath);
  const schema = readSchemaObject(input.schema);
  const active = schema.controls?.active;
  const isGated = from
    ? from.isGated || input.gates.length > 1
    : input.gates.length > 0;
  const facts = checkAuthored(context, slot, input, isGated);
  const gates: BlueprintGate[] = input.gates.slice();
  if (statesCondition(active) && !remainingTargets && !input.isAdmissionOnly)
    gates.push(
      createBlueprintGate({
        kind: CONTROL_KEY.active,
        schemaPath: appendSegment(
          appendSegment(schemaPath, SCHEMA_GROUP.controls),
          CONTROL_KEY.active,
        ),
        condition: active,
        isFragmentActive: input.isFragment ? true : undefined,
      }),
    );
  const targets = remainingTargets ?? (
    typeof schema.$ref === 'string'
      ? collectReferenceGates(context, input, schema.$ref, visiting, input.isAdmissionOnly ? [] : gates)
      : undefined
  );
  // A condition of the piece, or of what it refers to, chooses it: it takes part in the field also inside an alternative.
  const piece: SchemaInput =
    input.isFragment && gates.length > input.gates.length
      ? { ...input, context: DECLARATION_CONTEXT_CONJUNCTION }
      : input;
  // The first declaration of an address has none to be told from, so names begin with the second one.
  const name = slot.entries.length > 0 ? nameEntry(piece) : undefined;
  if (name !== undefined)
    slot.entriesByName ??= new Map(slot.entries.map((each) => [nameEntry(each.input), each]));
  const known = name === undefined ? undefined : slot.entriesByName?.get(name);
  // The stack begins with the end of the chain, and the definition before it states the last reference.
  const last = targets && targets.length > 1 ? readSchemaObject(targets[1].schema) : undefined;
  const priority =
    input.referencePriority ??
    (targets?.length && !isBareReference(schema)
      ? { holder: schemaPath, rank: input.order, referenceDepths: [0] }
      : undefined);
  const way: SlotWay = {
    holder: input.fragment,
    from,
    isTarget: remainingTargets !== undefined,
    standing: {
      rank: input.order,
      depths: input.referencePriority?.referenceDepths ?? EMPTY_ARRAY,
    },
    gates,
    isMovable: input.isMovable === true,
  };
  const entry =
    known ??
    createDeclaration(
      context,
      slot,
      piece,
      priority,
      facts,
      isGated || gates.length > input.gates.length,
      way,
    );
  if (input.fragment && !context.isPublished)
    input.fragment.children.push(entry.fragment.id);
  if (known) {
    known.ways.push(way);
    if (way.holder) known.fragment.ways.push(readWay(way, way.holder));
    return known;
  }
  slot.entries.push(entry);
  if (name !== undefined) slot.entriesByName?.set(name, entry);
  if (last)
    Object.defineProperty(entry.declaration, EVIDENCE_KEY_LAST_REFERENCE, { value: last.$ref });
  const { fragment } = entry;
  const referenceTarget = targets?.pop();
  const hasPieces =
    schema.allOf !== undefined ||
    schema.if !== undefined ||
    schema.oneOf !== undefined ||
    schema.anyOf !== undefined;
  const stack =
    referenceTarget || hasPieces ? [...visiting, schemaPath] : visiting;
  if (referenceTarget)
    entry.target = collectDeclarations(
      context,
      slot,
      {
        ...piece,
        ...referenceTarget,
        gates: HOLDER_CONDITIONS,
        fragment,
        role: DECLARATION_ROLE_OVERLAY,
        referencePriority:
          priority && !isBareReference(schema)
            ? followReference(priority)
            : priority,
      },
      entry,
      stack,
      targets,
    );
  const discriminators =
    schema.controls?.discriminator === undefined
      ? undefined
      : readDiscriminatorBranches(context, input.schema, schemaPath);
  if (discriminators?.size) {
    context.discriminatorBranches ??= new Set();
    for (const branchPath of discriminators.keys())
      context.discriminatorBranches.add(branchPath);
  }
  if (!hasPieces) return entry;
  for (
    let keywordIndex = 0;
    keywordIndex < FRAGMENT_KEYWORDS.length;
    keywordIndex++
  ) {
    const [keyword, rank] = FRAGMENT_KEYWORDS[keywordIndex];
    if ((keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE) && schema.if === undefined)
      continue;
    const values =
      keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE
        ? [schema[keyword]]
        : schema[keyword];
    if (!isArray(values)) continue;
    for (let index = 0; index < values.length; index++) {
      const child = values[index];
      if (child === undefined || child === false) continue;
      const childPath =
        keyword === SCHEMA_KEYWORD_THEN || keyword === SCHEMA_KEYWORD_ELSE
          ? appendSegment(schemaPath, keyword)
          : appendSegment(appendSegment(schemaPath, keyword), index);
      const discriminator = discriminators?.get(childPath);
      // The copy of a tag stands without the conditions of its branch, so it holds nothing that a condition chooses.
      if (
        input.isAdmissionOnly &&
        (keyword === SCHEMA_KEYWORD_THEN ||
          keyword === SCHEMA_KEYWORD_ELSE ||
          discriminator !== undefined ||
          isConditionalPiece(context, child, childPath))
      )
        continue;
      entry.pieces.push(
        collectDeclarations(
          context,
          slot,
          createFragmentInput(
            piece,
            { gates: HOLDER_CONDITIONS, priority, fragment, condition: schema.if },
            {
              schema: child,
              schemaPath: childPath,
              keyword,
              rank,
              index,
              discriminator,
            },
          ),
          entry,
          stack,
        ),
      );
    }
  }
  return entry;
};

/**
 * Follow one reference without losing its enclosing owners.
 * @param priority - Setting precedence at the use, with a slot for the current level.
 * @returns The target's precedence at the same rank.
 */
function followReference(priority: NonNullable<SchemaInput['referencePriority']>) {
  const referenceDepths = priority.referenceDepths.slice();
  referenceDepths[referenceDepths.length - 1]++;
  return { ...priority, referenceDepths };
}
