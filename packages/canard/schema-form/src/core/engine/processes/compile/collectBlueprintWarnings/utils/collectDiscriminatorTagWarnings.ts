import { isArray } from '@winglet/common-utils/filter';

import { FORM_ERROR_LEVEL_WARNING } from '@/schema-form/constants/formError';
import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_INTEGER,
} from '@/schema-form/constants/jsonSchemaTypes';
import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  DISCRIMINATOR_UNREACHABLE_KIND,
} from '@/schema-form/core/engine/foundations/constants/declarationEvidence';

import { FormWarningCode } from '../../../../../../errors';
import type {
  BlueprintDiagnostic,
  BlueprintNode,
  PropertyDeclaration,
} from '../../../../structures/blueprint';

/**
 * Report each discriminator branch of a declaration that no value of the tag property can select.
 * @param node - The template that holds the tag property.
 * @param declaration - A declaration of that template whose gates name the branches.
 * @param emit - Receives one warning per unreachable branch.
 */
export function collectDiscriminatorTagWarnings(
  node: BlueprintNode,
  declaration: PropertyDeclaration,
  emit: (diagnostic: BlueprintDiagnostic) => void,
): void {
  for (const gate of declaration.gates) {
    if (gate.kind !== CONTROL_KEY.discriminator) continue;
    const descriptor = gate.condition;
    if (descriptor.isKindUnreachable || descriptor.values.length === 0) {
      emit({
        code: FormWarningCode.DiscriminatorBranchUnreachable,
        level: FORM_ERROR_LEVEL_WARNING,
        schemaPath: gate.schemaPath,
        details: {
          propertyName: descriptor.propertyName,
          reason: descriptor.isKindUnreachable
            ? DISCRIMINATOR_UNREACHABLE_KIND
            : 'empty',
        },
      });
      continue;
    }
    const tag = node.childEntries.find(
      (entry) => entry.name === descriptor.propertyName,
    )?.node;
    if (!tag) continue;
    const allowed: readonly unknown[] = isArray(tag.schemaType)
      ? tag.schemaType
      : [tag.schemaType];
    let hasInvalidDiscriminatorTag = false;

    const discriminatorValues = descriptor.values;
    for (
      let index = 0, count = discriminatorValues.length;
      index < count;
      index++
    ) {
      const value = discriminatorValues[index];

      if (
        value === null
          ? !tag.isNullable
          : !allowed.includes(
              isArray(value)
                ? SCHEMA_TYPE_ARRAY
                : typeof value === 'number' &&
                    Number.isInteger(value) &&
                    allowed.includes(SCHEMA_TYPE_INTEGER)
                  ? SCHEMA_TYPE_INTEGER
                  : typeof value,
            )
      ) {
        hasInvalidDiscriminatorTag = true;
        break;
      }
    }

    if (hasInvalidDiscriminatorTag) {
      emit({
        code: FormWarningCode.DiscriminatorBranchUnreachable,
        level: FORM_ERROR_LEVEL_WARNING,
        schemaPath: gate.schemaPath,
        details: { propertyName: descriptor.propertyName, reason: DISCRIMINATOR_UNREACHABLE_KIND },
      });
    }
  }
}
