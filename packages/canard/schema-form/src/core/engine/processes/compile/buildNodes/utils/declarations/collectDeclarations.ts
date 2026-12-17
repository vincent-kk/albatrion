import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isArray } from '@winglet/common-utils/filter';

import {
  appendSegment,
  readFormattedPointerSegment,
} from '@/schema-form/helpers/jsonPointer';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';
import { GATE_KIND_IF } from '@/schema-form/core/constants/gateKind';
import {
  EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT,
  EVIDENCE_KEY_OWN_TYPES,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DECLARATION_CONTEXT_CONJUNCTION,
  DECLARATION_CONTEXT_DECLARATION,
  DECLARATION_ROLE_DECLARATION,
  DECLARATION_ROLE_OVERLAY,
  DECLARATION_SCOPE_FRAGMENT,
  DECLARATION_SCOPE_NODE,
} from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import {
  SCHEMA_KEYWORD_ALL_OF,
  SCHEMA_KEYWORD_ANY_OF,
  SCHEMA_KEYWORD_ELSE,
  SCHEMA_KEYWORD_IF,
  SCHEMA_KEYWORD_ONE_OF,
  SCHEMA_KEYWORD_THEN,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { REFERENCE_SETTING_PRIORITY } from '../../../../../foundations/utils/selection/referenceSettingPriority';
import type {
  AnalysisContext,
  MutableFragment,
  SchemaInput,
} from '../../../types/analysis';
import type {
  BlueprintGate,
  PropertyDeclaration,
} from '../../../../../structures/blueprint';
import { readAllowedTypes } from '../../../utils/allowedTypes/readAllowedTypes';
import { readSchemaObject } from '../../../utils/analyze/readSchemaObject';
import { collectFieldActiveGates } from '../gates/collectFieldActiveGates';
import { createBlueprintGate } from '../gates/createBlueprintGate';
import { inferLiteralTypes } from '../nodeTypes/inferLiteralTypes';
import { inferStructureTypes } from '../nodeTypes/inferStructureTypes';
import { resolveReference } from '../references/resolveReference';
import { getResourceIndex } from '../references/resources/getResourceIndex';
import { collectSchemaCapabilities } from './collectSchemaCapabilities';
import { readDiscriminatorBranches } from './readDiscriminatorBranches';
import { validateControlGroups } from './validateControlGroups';
import { validatePresentation } from './validatePresentation';
import { validateSchemaOptions } from './validateSchemaOptions';

/** Annotates the lazily created `declarationOwners`; an argument-less `new Map()` would be `Map<any, any>`. */
type DeclarationOwners = Map<number, number>;

/** Keyword ranks form the authored total order, independent of object insertion order. */
const FRAGMENT_KEYWORDS = [
  [SCHEMA_KEYWORD_ALL_OF, 1],
  [SCHEMA_KEYWORD_THEN, 2],
  [SCHEMA_KEYWORD_ELSE, 2],
  [SCHEMA_KEYWORD_ONE_OF, 3],
  [SCHEMA_KEYWORD_ANY_OF, 4],
] as const;

/**
 * Expand one slot's fragments in keyword order without expanding child nodes.
 * @param context - Construction state owning IDs and fragment tables
 * @param input - Authored contribution and its inherited gate context
 * @param path - Data host of this slot
 * @param visiting - Authored positions currently expanded within this slot
 * @param ownerId - Root contribution whose reference and fragment overlays are expanded
 * @param result - Owner's ordered sink; omitted calls allocate their own array
 * @returns The sink after expansion, with finite reference cycles cut at re-entry
 */
export const collectDeclarations = (
  context: AnalysisContext,
  input: SchemaInput,
  path: string,
  visiting: readonly string[] = EMPTY_ARRAY,
  ownerId?: number,
  result: PropertyDeclaration[] = [],
): PropertyDeclaration[] => {
  if (visiting.includes(input.schemaPath)) return result;
  const schema = readSchemaObject(input.schema);
  if (
    input.schema !== context.schema &&
    (typeof schema.$id === 'string' || typeof schema.id === 'string')
  )
    getResourceIndex(context);
  validateControlGroups(
    context,
    input.schema,
    input.schemaPath,
    input.isFragment ?? false,
  );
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
  if (schema.controls?.active !== undefined) {
    gates.push(
      createBlueprintGate({
        kind: CONTROL_KEY.active,
        schemaPath: appendSegment(
          appendSegment(input.schemaPath, SCHEMA_GROUP.controls),
          CONTROL_KEY.active,
        ),
        condition: schema.controls.active,
      }),
    );
  }
  let referenceTarget: ReturnType<typeof resolveReference> | undefined;
  if (typeof schema.$ref === 'string') {
    let references: Set<string> | undefined;
    let reference = schema.$ref;
    let location = input.schemaPath;
    while (true) {
      const target = resolveReference(context, reference, location);
      referenceTarget ??= target;
      if (
        target.schemaPath === input.schemaPath ||
        visiting.includes(target.schemaPath) ||
        references?.has(target.schemaPath)
      )
        break;
      const targetSchema = readSchemaObject(target.schema);
      if (targetSchema.controls?.active !== undefined)
        gates.push(
          createBlueprintGate({
            kind: CONTROL_KEY.active,
            schemaPath: appendSegment(
              appendSegment(target.schemaPath, SCHEMA_GROUP.controls),
              CONTROL_KEY.active,
            ),
            condition: targetSchema.controls.active,
          }),
        );
      if (typeof targetSchema.$ref !== 'string') break;
      (references ??= new Set()).add(target.schemaPath);
      reference = targetSchema.$ref;
      location = target.schemaPath;
    }
  }
  const priority =
    input.referencePriority ??
    (referenceTarget && Object.getOwnPropertyNames(schema).length > 1
      ? { holder: input.schemaPath, rank: input.order, referenceDepth: 0 }
      : undefined);
  const declarationId = context.declarationId;
  const isDeclaration = input.role === DECLARATION_ROLE_DECLARATION;
  const fragment: MutableFragment = {
    id: context.fragments.length,
    hostPath: path,
    schemaPath: input.schemaPath,
    schema: input.schema,
    order: input.order.slice(),
    gates,
    declares: isDeclaration ? [declarationId] : [],
    overlays: isDeclaration ? [] : [declarationId],
    children: [],
  };
  context.fragments.push(fragment);
  if (input.fragment && !context.isPublished)
    input.fragment.children.push(fragment.id);
  const childActiveGates = collectFieldActiveGates({
    schema: input.schema,
    schemaPath: input.schemaPath,
    gates,
  });
  const declaration: PropertyDeclaration = {
    id: context.declarationId++,
    name: readFormattedPointerSegment(path, -1) ?? EMPTY_STRING,
    path,
    schemaPath: input.schemaPath,
    schema: input.schema,
    fragmentId: fragment.id,
    role: input.role,
    scope: input.isFragment ? DECLARATION_SCOPE_FRAGMENT : DECLARATION_SCOPE_NODE,
    isValidationOnly: false,
    ...(input.isAdmissionOnly && { isAdmissionOnly: true }),
    context: input.context,
    gates: fragment.gates.slice(),
    ...(childActiveGates === undefined ? {} : { childActiveGates }),
    order: fragment.order.slice(),
    ...(priority && { [REFERENCE_SETTING_PRIORITY]: priority }),
  };
  if (ownTypes !== undefined)
    Object.defineProperty(declaration, EVIDENCE_KEY_OWN_TYPES, {
      value: Object.freeze(ownTypes),
    });
  if (input.isDeclaredInFragment)
    Object.defineProperty(declaration, EVIDENCE_KEY_IS_DECLARED_IN_FRAGMENT, { value: true });
  if (schema.controls?.fields !== undefined) context.hasChildTargets = true;
  if (process.env.NODE_ENV !== 'production') {
    Object.freeze(fragment.order);
    Object.freeze(fragment.gates);
    Object.freeze(declaration.order);
    Object.freeze(declaration.gates);
  }
  result.push(declaration);
  const owner = ownerId ?? declaration.id;
  if (!context.capabilities.isBranchless) {
    const owners: DeclarationOwners = (context.declarationOwners ??= new Map());
    owners.set(declaration.id, owner);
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
    typeof schema.$ref !== 'string' &&
    schema.allOf === undefined &&
    schema.if === undefined &&
    schema.oneOf === undefined &&
    schema.anyOf === undefined
  )
    return result;
  const stack = [...visiting, input.schemaPath];
  if (typeof schema.$ref === 'string') {
    const target =
      referenceTarget ??
      resolveReference(context, schema.$ref, input.schemaPath);
    collectDeclarations(
      context,
      {
        ...input,
        ...target,
        gates,
        fragment,
        role: DECLARATION_ROLE_OVERLAY,
        referencePriority: priority && {
          ...priority,
          referenceDepth: priority.referenceDepth + 1,
        },
      },
      path,
      stack,
      owner,
      result,
    );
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
      const nestedGates = [...gates];
      const discriminator = discriminators?.get(childPath);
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
            condition: schema.if,
            isNegated: keyword === SCHEMA_KEYWORD_ELSE,
          }),
        );
      const branch = keyword === SCHEMA_KEYWORD_ONE_OF || keyword === SCHEMA_KEYWORD_ANY_OF;
      const active = readSchemaObject(child).controls?.active;
      const declarationOnly =
        input.context === DECLARATION_CONTEXT_DECLARATION ||
        (branch && active === undefined && discriminator === undefined);
      collectDeclarations(
        context,
        {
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
              referenceDepth: 0,
            },
          }),
          fragment,
          isFragment: true,
        },
        path,
        stack,
        owner,
        result,
      );
    }
  }
  return result;
};
