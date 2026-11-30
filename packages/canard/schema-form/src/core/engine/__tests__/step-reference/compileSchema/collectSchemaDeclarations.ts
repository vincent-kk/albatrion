import { hasOwnProperty } from '@winglet/common-utils/lib';

import { OutsideReferenceError } from '../OutsideReferenceError';
import { append } from '../append';
import type { ConditionProvider } from '../compileCondition';
import { compileExpression } from '../compileExpression';
import { same } from '../same';
import type { Value } from '../types';
import type { SchemaDeclaration } from './compiledTemplate';
import { conditionExpression } from './conditionExpression';
import type { localReferences } from './localReferences';
import { readDiscriminatorValues } from './readDiscriminatorValues';
import { schemaRecord } from './schemaRecord';

/** Syntax decoded by this front end, including validation-only field keywords. */
const fieldKeywords = [
  'type',
  'default',
  'properties',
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
  'required',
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
  const references: SchemaDeclaration[] = [];
  for (let source = input; hasOwnProperty(source.schema, '$ref'); ) {
    if (typeof source.schema.$ref !== 'string')
      throw new OutsideReferenceError('$ref');
    const next = resolve(source.schema.$ref, source.schemaPath);
    if (
      next.schemaPath === schemaPath ||
      visiting.includes(next.schemaPath) ||
      references.some((item) => item.schemaPath === next.schemaPath)
    )
      break;
    source = { ...source, ...next };
    references.push(source);
  }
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
  const current = { ...input, conditions };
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
