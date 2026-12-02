import {
  filter as filterArray,
  map as mapArray,
} from '@winglet/common-utils/array';
import { isArray, isPlainObject } from '@winglet/common-utils/filter';

import type { Fn } from '@aileron/declare';

import { RESERVED_OPTION_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import { FormWarningCode } from '../../../../../errors';
import { SCHEMA_GROUP } from '../../../constants/schemaGroup';
import {
  SCHEMA_LIST_KEYWORDS,
  SCHEMA_MAP_KEYWORDS,
  SCHEMA_SINGLE_KEYWORDS,
} from '../../../constants/schemaKeywords';
import type { BlueprintDiagnostic } from '../../types/blueprint';
import type { BlueprintNode } from '../../types/node';
import type { BlueprintSchema } from '../../types/schema';
import { readSchemaObject } from '../../utils/analyze/readSchemaObject';

/** Form-only groups that a terminal ignores. */
const FORM_GROUP_KEYS = Object.values(SCHEMA_GROUP);

/** Composition lists whose fragments can vote at their host's address. */
const SAME_ADDRESS_LISTS = new Set(['allOf', 'oneOf', 'anyOf']);

/**
 * Find ignored form groups below a terminal without following reference targets.
 * @param node - Terminal node whose authored contributions are inspected
 * @param emit - Root-local diagnostic consumer with duplicate suppression
 * @param useSelectedStrategy - Whether same-address fragments participate at the host
 * @returns Nothing; visits schema positions only, leaving literal data opaque
 */
export const collectInlineTerminalWarnings = (
  node: BlueprintNode,
  emit: Fn<[diagnostic: BlueprintDiagnostic]>,
  useSelectedStrategy = false,
): void => {
  const pending: {
    schema: BlueprintSchema;
    schemaPath: string;
    isRoot: boolean;
    ancestors: object[];
  }[] = mapArray(
    filterArray(
      node.declarations,
      (declaration) => declaration.role === 'declaration',
    ),
    ({ schema, schemaPath }) => ({
      schema,
      schemaPath,
      isRoot: true,
      ancestors: [],
    }),
  );
  const keys: string[] = [];
  const paths: string[] = [];
  while (pending.length) {
    const entry = pending.pop()!;
    if (
      typeof entry.schema === 'boolean' ||
      entry.ancestors.includes(entry.schema)
    )
      continue;
    const ancestors = [...entry.ancestors, entry.schema];
    const record = readSchemaObject(entry.schema);
    if (!entry.isRoot)
      for (const keyword of FORM_GROUP_KEYS)
        if (record[keyword] !== undefined) {
          if (keyword === SCHEMA_GROUP.options) {
            const options = record.options;
            if (!isPlainObject(options)) continue;
            let hasReservedOption = false;
            for (let index = 0; index < RESERVED_OPTION_KEYS.length; index++)
              if (options[RESERVED_OPTION_KEYS[index]] !== undefined) {
                hasReservedOption = true;
                break;
              }
            if (!hasReservedOption) continue;
          }
          if (!keys.includes(keyword)) keys.push(keyword);
          if (!paths.includes(entry.schemaPath)) paths.push(entry.schemaPath);
        }
    /* eslint-disable @typescript-eslint/consistent-type-assertions -- Map-keyword children are unvalidated authored values the warning walk reads as schemas; a guard would change which values it visits. */
    for (const keyword of SCHEMA_MAP_KEYWORDS)
      if (record[keyword] && typeof record[keyword] === 'object')
        for (const [name, child] of Object.entries(record[keyword]))
          pending.push({
            schema: child as BlueprintSchema,
            schemaPath: appendSegment(
              appendSegment(entry.schemaPath, keyword),
              name,
            ),
            isRoot: false,
            ancestors,
          });
    /* eslint-enable @typescript-eslint/consistent-type-assertions */
    for (const keyword of SCHEMA_LIST_KEYWORDS) {
      if (isArray(record[keyword])) {
        const keywordSchemas = record[keyword];
        for (
          let index = 0, count = keywordSchemas.length;
          index < count;
          index++
        ) {
          if (!(index in keywordSchemas)) continue;
          const child: BlueprintSchema = keywordSchemas[index];

          pending.push({
            schema: child,
            schemaPath: appendSegment(
              appendSegment(entry.schemaPath, keyword),
              index,
            ),
            isRoot:
              useSelectedStrategy &&
              entry.isRoot &&
              SAME_ADDRESS_LISTS.has(keyword),
            ancestors,
          });
        }
      }
    }
    for (const keyword of SCHEMA_SINGLE_KEYWORDS) {
      const child = record[keyword];

      if (isArray(child)) {
        for (let index = 0, count = child.length; index < count; index++) {
          if (!(index in child)) continue;
          const item: BlueprintSchema = child[index];

          pending.push({
            schema: item,
            schemaPath: appendSegment(
              appendSegment(entry.schemaPath, keyword),
              index,
            ),
            isRoot: false,
            ancestors,
          });
        }
      } else {
        if (typeof child === 'boolean' || (child && typeof child === 'object'))
          pending.push({
            schema: child,
            schemaPath: appendSegment(entry.schemaPath, keyword),
            isRoot:
              useSelectedStrategy &&
              entry.isRoot &&
              (keyword === 'then' || keyword === 'else'),
            ancestors,
          });
      }
    }
  }
  if (keys.length)
    emit({
      code: FormWarningCode.TerminalSubtreeKeyIgnoredForForm,
      level: 'warning',
      schemaPath: node.schemaPath,
      details: {
        keys:
          process.env.NODE_ENV !== 'production'
            ? Object.freeze(keys.sort())
            : keys.sort(),
        paths:
          process.env.NODE_ENV !== 'production'
            ? Object.freeze(paths.sort())
            : paths.sort(),
      },
    });
};
