import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import { createPieceCounter } from '@/schema-form/core/engine/foundations/utils/repeats/createPieceCounter';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { EVIDENCE_KEY_LAST_REFERENCE } from '@/schema-form/core/engine/foundations/constants/declarationEvidence';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import {
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import type { AnalysisContext, SchemaInput } from '../../../types/analysis';
import { FRAGMENT_KEYWORDS } from '../../constants/fragmentKeywords';
import {
  type BlueprintGate,
  type PropertyDeclaration,
  createBlueprintGate,
} from '../../../../../structures/blueprint';
import { readAllowedTypes } from '../../../utils/allowedTypes/readAllowedTypes';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { statesCondition } from '../../../utils/analyze/statesCondition';
import { inferLiteralTypes } from '../nodeTypes/inferLiteralTypes';
import { inferStructureTypes } from '../nodeTypes/inferStructureTypes';
import { isConditionalPiece } from '../references/collectStaticSchemas/isConditionalPiece';
import type { ReferenceTarget } from '../references/resolveReference';
import { getResourceIndex } from '../references/resources/getResourceIndex';
import { collectSchemaCapabilities } from './collectSchemaCapabilities';
import { readDiscriminatorBranches } from './readDiscriminatorBranches';
import { validateControlGroups } from './validateControlGroups';
import { validatePresentation } from './validatePresentation';
import { validateRootActive } from './validateRootActive';
import { validateSchemaOptions } from './validateSchemaOptions';
import { collectReferenceGates } from './utils/collectReferenceGates';
import { createDeclaration } from './collectDeclarations/createDeclaration';
import { createFragmentInput } from './collectDeclarations/createFragmentInput';
import { throwCircularFragment } from './collectDeclarations/throwCircularFragment';

/** Annotates the lazily created maps by declaration id; an argument-less `new Map()` would be `Map<any, any>`. */
type DeclarationIds = Map<number, number>;
/** The same for the owners of a declaration. */
type DeclarationOwners = Map<number, readonly number[]>;

/**
 * Expand one slot's fragments in keyword order without expanding child nodes.
 * @param context - Construction state owning IDs and fragment tables
 * @param input - Authored contribution and its inherited gate context
 * @param path - Data host of this slot
 * @param visiting - Authored positions currently expanded within this slot
 * @param ownerId - Root contribution whose reference and fragment overlays are expanded
 * @param result - Owner's ordered sink; omitted calls allocate their own array
 * @param remainingTargets - Stack consumed only by reference overlays whose gates the holder already collected
 * @returns The sink after expansion
 * @throws INVALID_CONTROL_SHAPE when a root declaration can turn off the form, CIRCULAR_FRAGMENT when a definition comes back
 *   to this slot through fragments and references
 */
export const collectDeclarations = (
  context: AnalysisContext,
  input: SchemaInput,
  path: string,
  visiting: readonly string[] = EMPTY_ARRAY,
  ownerId?: number,
  result: PropertyDeclaration[] = [],
  remainingTargets?: ReferenceTarget[],
): PropertyDeclaration[] => {
  if (visiting.includes(input.schemaPath))
    throwCircularFragment(context, visiting, input.schemaPath);
  const schema = readSchemaObject(input.schema);
  if (
    input.schema !== context.schema &&
    (typeof schema.$id === 'string' || typeof schema.id === 'string')
  )
    getResourceIndex(context);
  validateControlGroups(context, input.schema, input.schemaPath);
  validateSchemaOptions(context, schema.options, input.schemaPath);
  validatePresentation(context, schema.presentation, input.schemaPath);
  const { schemaPath } = input;
  const ownTypes =
    readAllowedTypes(input.schema, schemaPath, context.options) ??
    inferStructureTypes(input.schema) ??
    (schema.const !== undefined || schema.enum !== undefined
      ? inferLiteralTypes([input], schemaPath)
      : undefined);
  if (!context.isPublished) {
    collectSchemaCapabilities(context, input.schema);
    if (input.gates.length || input.context === DECLARATION_CONTEXT_DECLARATION)
      context.capabilities.isBranchless = false;
  }
  const gates: BlueprintGate[] = input.gates.slice();
  const active = schema.controls?.active;
  if (active !== undefined) {
    const key = CONTROL_KEY.active;
    const group = SCHEMA_GROUP.controls;
    const activePath = appendSegment(appendSegment(schemaPath, group), key);
    validateRootActive(context, path, input.isFragment, active, activePath);
    if (statesCondition(active) && !remainingTargets && !input.isAdmissionOnly)
      gates.push(
        createBlueprintGate({
          kind: key,
          schemaPath: activePath,
          condition: active,
          ...(input.isFragment && { isFragmentActive: true }),
        }),
      );
  }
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
  // The stack begins with the end of the chain, and the definition before it states the last reference.
  const last = targets && targets.length > 1 ? readSchemaObject(targets[1].schema) : undefined;
  const referenceTarget = targets?.pop();
  // Only what a declaration of the field leads to can come in several ways.
  if (ownerId !== undefined)
    (context.countPiece ??= createPieceCounter())(ownerId, input.schemaPath);
  const priority =
    input.referencePriority ??
    (referenceTarget && Object.getOwnPropertyNames(schema).length > 1
      ? { holder: input.schemaPath, rank: input.order, referenceDepths: [0] }
      : undefined);
  const { declaration, fragment } = createDeclaration(
    context,
    piece,
    path,
    gates,
    priority,
    ownTypes,
  );
  if (last)
    Object.defineProperty(declaration, EVIDENCE_KEY_LAST_REFERENCE, { value: last.$ref });
  if (schema.controls?.fields !== undefined) context.hasChildTargets = true;
  result.push(declaration);
  const owner = ownerId ?? declaration.id;
  if (!context.capabilities.isBranchless) {
    const owners: DeclarationOwners = (context.declarationOwners ??= new Map());
    owners.set(declaration.id, [owner]);
  }
  const discriminators =
    schema.controls?.discriminator === undefined
      ? undefined
      : readDiscriminatorBranches(context, input.schema, input.schemaPath);
  if (discriminators?.size) {
    context.discriminatorBranches ??= new Set();
    for (const branchPath of discriminators.keys())
      context.discriminatorBranches.add(branchPath);
  }
  if (
    !referenceTarget &&
    schema.allOf === undefined &&
    schema.if === undefined &&
    schema.oneOf === undefined &&
    schema.anyOf === undefined
  )
    return result;
  const stack = [...visiting, input.schemaPath];
  if (referenceTarget) {
    collectDeclarations(
      context,
      {
        ...piece,
        ...referenceTarget,
        gates,
        fragment,
        role: DECLARATION_ROLE_OVERLAY,
        referencePriority: priority && followReference(priority),
      },
      path,
      stack,
      owner,
      result,
      targets,
    );
    const { id } = result[result.length - 1];
    if (id !== declaration.id) {
      const ends: DeclarationIds = (context.targetEnds ??= new Map());
      ends.set(declaration.id, id);
    }
  }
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
          ? appendSegment(input.schemaPath, keyword)
          : appendSegment(appendSegment(input.schemaPath, keyword), index);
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
      collectDeclarations(
        context,
        createFragmentInput(
          piece,
          { gates, priority, fragment, condition: schema.if },
          {
            schema: child,
            schemaPath: childPath,
            keyword,
            rank,
            index,
            discriminator,
          },
        ),
        path,
        stack,
        owner,
        result,
      );
    }
  }
  return result;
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
