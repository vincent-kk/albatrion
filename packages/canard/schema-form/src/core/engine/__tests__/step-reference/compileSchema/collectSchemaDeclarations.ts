import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import type { ConditionProvider } from '../compileCondition';
import { compileExpression } from '../compileExpression';
import { same } from '../same';
import type { ReferenceSettingPriority, Value } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
import { conditionExpression } from './conditionExpression';
import type { localReferences } from './localReferences';
import { readDiscriminatorValues } from './readDiscriminatorValues';
import { resolveReferenceChain } from './resolveReferenceChain';
import { schemaRecord } from './schemaRecord';

/** Syntax decoded by this front end, including validation-only field keywords. */
const fieldKeywords = [
  'type',
  'default',
  'properties',
  'title',
  'items',
  'prefixItems',
  'additionalItems',
  'controls',
  'allOf',
  'if',
  'then',
  'else',
  'oneOf',
  'anyOf',
  'nullable',
  'options',
  'presentation',
  'required',
  'readOnly',
  'additionalProperties',
  'const',
  'enum',
  'minLength',
  'maxLength',
  'pattern',
  'format',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
  'dependentRequired',
  'propertyNames',
  '$ref',
  '$defs',
  'definitions',
  '$schema',
  '$id',
  'id',
];

/**
 * Expand the fragments authoring contributions at this same field.
 * @param input - One field or fragment.
 * @param depth - Data depth at which its conditions read the host.
 * @param resolve - Access to reference targets in the original document.
 * @param provider - Compiles JSON Schema conditions without engine state.
 * @param visiting - Authored schemas expanded at this same slot.
 * @returns Contributions in collection preorder, before vector comparison.
 */
export function collectSchemaDeclarations(
  input: SchemaDeclaration,
  depth: number,
  resolve: ReturnType<typeof localReferences>,
  provider: ConditionProvider,
  visiting: readonly string[] = [],
): SchemaDeclaration[] {
  const { schema, schemaPath, rank } = input;
  if (visiting.includes(schemaPath)) return [];
  for (const key of Object.keys(schema))
    if (!fieldKeywords.includes(key)) throw new OutsideReferenceError(key);
  const references = resolveReferenceChain(input, resolve, visiting);
  const conditions = [...input.conditions];
  if (!input.controlGroup)
    for (const source of [input, ...references]) {
      const controls = schemaRecord(source.schema.controls ?? {}, 'controls');
      const path = append(append(source.schemaPath, 'controls'), 'active');
      if (
        hasOwnProperty(controls, 'active') &&
        !conditions.some(
          (condition) =>
            condition.depth === depth && condition.schemaPath === path,
        )
      )
        conditions.push({
          kind: 'active',
          schemaPath: path,
          depth,
          expression: compileExpression(controls.active, 'active'),
        });
    }
  const priority = input.referencePriority ?? (references[0] && Object.getOwnPropertyNames(schema).length > 1
    ? { holder: schemaPath, rank, referenceDepth: 0 }
    : undefined);
  const current = { ...input, conditions, ...(priority && { referencePriority: priority }) };
  const stack = [...visiting, schemaPath];
  const result: SchemaDeclaration[] = [current];
  if (references[0])
    result.push(
      ...collectSchemaDeclarations(
        {
          ...current,
          schema: references[0].schema,
          schemaPath: references[0].schemaPath,
          reference: true,
          referencePriority: priority && { ...priority, referenceDepth: priority.referenceDepth + 1 },
        },
        depth,
        resolve,
        provider,
        stack,
      ),
    );
  if (schema.allOf !== undefined) {
    if (!Array.isArray(schema.allOf)) throw new OutsideReferenceError('allOf');
    schema.allOf.forEach((fragment, index) => {
      if (fragment === false) return;
      result.push(
        ...collectSchemaDeclarations(
          {
            schema: schemaRecord(fragment, 'allOf'),
            schemaPath: append(append(schemaPath, 'allOf'), String(index)),
            rank: [...rank, 1, index],
            ...(priority && {
              referencePriority: { ...priority, rank: [...priority.rank, 1, index], referenceDepth: 0 },
            }),
            conditions: current.conditions,
            fragment: true,
            declarationOnly: current.declarationOnly,
          },
          depth,
          resolve,
          provider,
          stack,
        ),
      );
    });
  }
  if (hasOwnProperty(schema, 'if')) {
    const expression = conditionExpression(schema.if, provider);
    for (const [index, keyword] of ['then', 'else'].entries()) {
      const branch = schema[keyword];
      if (branch === undefined || branch === false) continue;
      result.push(
        ...collectSchemaDeclarations(
          {
            schema: schemaRecord(branch, keyword),
            schemaPath: append(schemaPath, keyword),
            rank: [...rank, 2, index],
            ...(priority && {
              referencePriority: { ...priority, rank: [...priority.rank, 2, index], referenceDepth: 0 },
            }),
            conditions: [
              ...current.conditions,
              {
                kind: 'if',
                schemaPath: append(schemaPath, 'if'),
                depth,
                expression,
                isNegated: index === 1,
              },
            ],
            fragment: true,
            declarationOnly: current.declarationOnly,
          },
          depth,
          resolve,
          provider,
          stack,
        ),
      );
    }
  }
  const controls = schemaRecord(schema.controls ?? {}, 'controls');
  const discriminator = controls.discriminator;
  if (
    discriminator !== undefined &&
    (typeof discriminator !== 'string' || !discriminator)
  )
    throw new OutsideReferenceError('discriminator');
  for (const [keyword, rankValue] of [
    ['oneOf', 3],
    ['anyOf', 4],
  ] as const) {
    const alternatives = schema[keyword];
    if (alternatives === undefined) continue;
    if (!Array.isArray(alternatives)) throw new OutsideReferenceError(keyword);
    const previousTags: unknown[] = [];
    for (const [index, alternative] of alternatives.entries()) {
      if (alternative === false) continue;
      const schema = schemaRecord(alternative, keyword);
      const schemaPath = append(
        append(current.schemaPath, keyword),
        String(index),
      );
      const tags =
        typeof discriminator === 'string'
          ? readDiscriminatorValues(
              { schema, schemaPath },
              discriminator,
              resolve,
            )
          : undefined;
      if (
        keyword === 'oneOf' &&
        tags?.some((tag) => previousTags.some((value) => same(tag, value)))
      )
        throw new OutsideReferenceError('discriminator');
      previousTags.push(...(tags ?? []));
      const guard =
        typeof discriminator === 'string' && tags
          ? [
              {
                kind: 'discriminator' as const,
                schemaPath,
                depth,
                discriminatorName: discriminator,
                expression: {
                  paths: [append('.', discriminator)],
                  run: ([value]: Value[]) =>
                    tags.some((tag) => same(tag, value)),
                },
              },
            ]
          : [];
      result.push(
        ...collectSchemaDeclarations(
          {
            schema,
            schemaPath,
            rank: [...rank, rankValue, index],
            ...(priority && {
              referencePriority: { ...priority, rank: [...priority.rank, rankValue, index], referenceDepth: 0 },
            }),
            conditions: [...current.conditions, ...guard],
            fragment: true,
            declarationOnly:
              current.declarationOnly ||
              (!guard.length &&
                !hasOwnProperty(
                  schemaRecord(schema.controls ?? {}, 'controls'),
                  'active',
                )),
          },
          depth,
          resolve,
          provider,
          stack,
        ),
      );
    }
  }
  return result;
}

/**
 * Order only single-valued suppliers within each reference chain.
 * @param authored - Selected suppliers in established declaration order.
 * @param priorityOf - The reference scope, aligned rank, and depth of a supplier.
 * @returns The original list unless the reference policy changes its ordering.
 */
export function orderReferenceSettings<Supplier>(
  authored: readonly Supplier[],
  priorityOf: (supplier: Supplier) => ReferenceSettingPriority | undefined,
): readonly Supplier[] {
  if (authored.length < 2) return authored;
  let groups: Map<string, { index: number; depth: number }[]> | undefined;
  for (let index = 0; index < authored.length; index++) {
    const priority = priorityOf(authored[index]);
    if (!priority) continue;
    groups ??= new Map();
    const key = JSON.stringify([priority.holder, priority.rank]);
    const group = groups.get(key);
    const entry = { index, depth: priority.referenceDepth };
    if (group) group.push(entry);
    else groups.set(key, [entry]);
  }
  let ordered: Supplier[] | undefined;
  for (const group of groups?.values() ?? []) {
    if (!group.some(({ depth }) => depth !== group[0].depth)) continue;
    const sorted = group.slice().sort((left, right) => right.depth - left.depth);
    for (let index = 0; index < group.length; index++) {
      const source = sorted[index].index;
      const destination = group[index].index;
      if (source !== destination) (ordered ??= authored.slice())[destination] = authored[source];
    }
  }
  return ordered ?? authored;
}
