import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import { DECLARATION_CONTEXT_DECLARATION } from '@/schema-form/core/engine/foundations/constants/declaration';
import { SCHEMA_GROUP } from '@/schema-form/core/engine/foundations/constants/schemaGroup';
import { appendSegment } from '@/schema-form/helpers/jsonPointer';

import type { AnalysisContext, SchemaInput } from '../../../../types/analysis';
import { readSchemaObject } from '../../../../utils/analyze/readSchemaObject';
import type { AuthoredFacts, Slot } from '../../../types/slot';
import { collectSchemaCapabilities } from '../collectSchemaCapabilities';
import { getResourceIndex } from '../../references/resources/getResourceIndex';
import { inferLiteralTypes } from '../../nodeTypes/inferLiteralTypes';
import { inferStructureTypes } from '../../nodeTypes/inferStructureTypes';
import { readAllowedTypes } from '../../../../utils/allowedTypes/readAllowedTypes';
import { validateControlGroups } from '../validateControlGroups';
import { validatePresentation } from '../validatePresentation';
import { validateRootActive } from '../validateRootActive';
import { validateSchemaOptions } from '../validateSchemaOptions';

/**
 * Check what a declaration says and read the types it states, the first time it comes to an address.
 * @param context - Construction state; gains the features the declaration uses.
 * @param slot - The declarations of the address; keeps what was read.
 * @param input - The declaration as it comes.
 * @param isGated - Whether something around it chooses it.
 * @returns What it states.
 * @throws When a control, an option or a type has no valid form, or a root declaration can turn off the form.
 */
export function checkAuthored(
  context: AnalysisContext,
  slot: Slot,
  input: SchemaInput,
  isGated: boolean,
): AuthoredFacts {
  const { schemaPath, isFragment = false } = input;
  // The first declaration of an address meets nothing that is read already.
  if (slot.entries.length > 0) {
    slot.read ??= new Map(slot.entries.map((entry) => [nameFacts(entry.input), entry.facts]));
    const known = slot.read.get(nameFacts(input));
    if (known) return known;
  }
  const schema = readSchemaObject(input.schema);
  if (
    input.schema !== context.schema &&
    (typeof schema.$id === 'string' || typeof schema.id === 'string')
  )
    getResourceIndex(context);
  validateControlGroups(context, input.schema, schemaPath);
  validateSchemaOptions(context, schema.options, schemaPath);
  validatePresentation(context, schema.presentation, schemaPath);
  const ownTypes =
    readAllowedTypes(input.schema, schemaPath, context.options) ??
    inferStructureTypes(input.schema) ??
    (schema.const !== undefined || schema.enum !== undefined
      ? inferLiteralTypes([input], schemaPath)
      : undefined);
  if (!context.isPublished) {
    collectSchemaCapabilities(context, input.schema);
    if (isGated || input.context === DECLARATION_CONTEXT_DECLARATION)
      context.capabilities.isBranchless = false;
  }
  const active = schema.controls?.active;
  if (active !== undefined) {
    const group = appendSegment(schemaPath, SCHEMA_GROUP.controls);
    const activePath = appendSegment(group, CONTROL_KEY.active);
    validateRootActive(context, slot.path, isFragment, active, activePath);
  }
  if (schema.controls?.fields !== undefined) context.hasChildTargets = true;
  const facts = { ownTypes };
  slot.read?.set(nameFacts(input), facts);
  return facts;
}

/** Name an authored address and whether it stands as a fragment there. */
const nameFacts = ({ schemaPath, isFragment = false }: SchemaInput): string =>
  schemaPath + ' ' + isFragment;
