import {
  filter as filterArray,
  map as mapArray,
} from '@winglet/common-utils/array';
import { isPlainObject } from '@winglet/common-utils/filter';

import type { Fn } from '@aileron/declare';

import { RESERVED_OPTION_KEYS } from '@/schema-form/constants/reservedSchemaKeys';
import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  DECLARATION_ROLE_DECLARATION,
} from '@/schema-form/core/engine/foundations/constants/declaration';

import { FormWarningCode } from '../../../../../../errors';
import { SCHEMA_GROUP } from '../../../../foundations/constants/schemaGroup';
import type { BlueprintDiagnostic, BlueprintNode } from '../../../../structures/blueprint';
import { readSchemaObject } from '../../utils/analyze/readSchemaObject';
import { pushSubschemas } from './collectInlineTerminalWarnings/pushSubschemas';
import type { SchemaPosition } from './collectInlineTerminalWarnings/pushSubschemas';

/** Form-only groups that a terminal ignores. */
const FORM_GROUP_KEYS = Object.values(SCHEMA_GROUP);

/**
 * Tell whether authored options hold a key the form reads.
 * @param options - Authored `options` value
 * @returns False for options that only the rendering components read
 */
const hasReservedOption = (options: unknown): boolean =>
  isPlainObject(options) &&
  RESERVED_OPTION_KEYS.some((key) => options[key] !== undefined);

/**
 * Find ignored form groups below a terminal without following reference targets.
 * @param node - Terminal node whose authored contributions are inspected
 * @param emit - Root-local diagnostic consumer with duplicate suppression
 * @returns Nothing; visits schema positions only, leaving literal data opaque
 */
export const collectInlineTerminalWarnings = (
  node: BlueprintNode,
  emit: Fn<[diagnostic: BlueprintDiagnostic]>,
): void => {
  const pending: SchemaPosition[] = mapArray(
    filterArray(
      node.declarations,
      (declaration) => declaration.role === DECLARATION_ROLE_DECLARATION,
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
          if (keyword === SCHEMA_GROUP.options && !hasReservedOption(record.options))
            continue;
          if (!keys.includes(keyword)) keys.push(keyword);
          if (!paths.includes(entry.schemaPath)) paths.push(entry.schemaPath);
        }
    pushSubschemas(pending, entry, record, ancestors);
  }
  if (keys.length)
    emit({
      code: FormWarningCode.TerminalSubtreeKeyIgnoredForForm,
      level: FORM_ERROR_LEVEL_WARNING,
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
