import { EMPTY_ARRAY } from '@winglet/common-utils/constant';
import { isPlainObject } from '@winglet/common-utils/filter';

import { CONTROL_KEY } from '@/schema-form/core/engine/foundations/constants/controlKey';
import {
  SCHEMA_KEYWORD_DEFAULT,
} from '@/schema-form/core/engine/foundations/constants/schemaKeywords';

import { declaresChildren } from '../../../../../../foundations/utils/selection/declaresChildren';
import type { BlueprintSchema } from '../../../../../../structures/blueprint';
import type { CallbackSite } from '../../../../structures/contract/types/calculator';
import type { ContributionInput } from '../../../../structures/contract/types/graphInput';
import type { BuildScope } from '../../types/buildScope';
import { getControlPath } from './readControlFacets/getControlPath';
import { readControl } from './readControlFacets/readControl';
import { readInjectionContext } from './readControlFacets/readInjectionContext';
import { readOutputOptions } from './readControlFacets/readOutputOptions';
import { readExpressionReads } from './readExpressionReads';

/** The model-read members a contribution's own schema supplies. */
type ControlFacets = Pick<
  ContributionInput,
  | 'readOnly' | 'flags' | 'default' | 'derived' | 'omitEmpty'
  | 'omitTrailingEmpty' | 'propertyOrder' | 'required' | 'watch' | 'resetInteraction' | 'inject'
>;

/**
 * A fragment without child declarations supplies its own value rules and flags to the host.
 * String expressions use the compiled expression at their authored address.
 * @param scope - The build's caches
 * @param schema - The contribution's schema
 * @param schemaPath - The contribution's authored address
 * @param isNodeScope - Whether this declaration supplies node-only controls
 * @param source - The controls authored at `schemaPath` when `schema` is a reduced copy of them (a group element's);
 * absent when `schema` holds them
 * @returns The members, each absent when not authored
 */
export function readControlFacets(
  scope: BuildScope,
  schema: BlueprintSchema,
  schemaPath: string,
  isNodeScope: boolean,
  source?: Readonly<Record<string, unknown>>,
): ControlFacets {
  if (typeof schema !== 'object') return {};
  const controls: Readonly<Record<string, unknown>> = isPlainObject(schema.controls) ? schema.controls : {};
  const nodeControls = isNodeScope ? controls : {};
  const own = isNodeScope || !declaresChildren(schema) ? controls : nodeControls;
  const authored = source ?? controls;
  const options = isPlainObject(schema.options) ? schema.options : {};
  const derived = readControl(scope, own, authored, schemaPath, CONTROL_KEY.derived);
  const inject = nodeControls.inject;
  const watch = nodeControls.watch;
  const flags = {
    visible: readControl(scope, own, authored, schemaPath, CONTROL_KEY.visible),
    readOnly: readControl(scope, own, authored, schemaPath, CONTROL_KEY.readOnly),
    disabled: readControl(scope, own, authored, schemaPath, CONTROL_KEY.disabled),
  };
  return {
    ...(schema.readOnly === true && { readOnly: true }),
    ...(Object.values(flags).some((flag) => flag !== undefined) && { flags }),
    ...(own.default !== undefined ? { default: { value: own.default, schemaPath: getControlPath(schemaPath, CONTROL_KEY.default) } }
      : SCHEMA_KEYWORD_DEFAULT in schema ? { default: { value: schema.default } } : {}),
    ...(typeof derived === 'object' ? { derived: { expression: derived } }
      : typeof own.derived === 'string' ? {
        derived: {
          isBlank: true,
          // A switch away from this declaration changes the observed formula even if the field already has a value.
          expression: Object.freeze({
            schemaPath: getControlPath(schemaPath, CONTROL_KEY.derived),
            reads: EMPTY_ARRAY,
            evaluate: () => undefined,
          }),
        },
      } : {}),
    ...readOutputOptions(options),
    ...(Array.isArray(options.propertyOrder) && { propertyOrder: options.propertyOrder }),
    ...(Array.isArray(schema.required) && { required: schema.required }),
    // A single string supplies no paths, just as in the effective schema's watchValues.
    ...(Array.isArray(watch) ? { watch: readExpressionReads(watch.map(String)) }
      : typeof watch === 'string' ? { watch: EMPTY_ARRAY } : {}),
    ...(CONTROL_KEY.resetInteraction in nodeControls && { resetInteraction: readControl(scope, nodeControls, authored, schemaPath, CONTROL_KEY.resetInteraction) }),
    ...(typeof inject === 'function' && {
      inject: {
        schemaPath: getControlPath(schemaPath, 'inject'),
        handle: (value: unknown, site: CallbackSite) =>
          inject(value, readInjectionContext(site)),
      },
    }),
  };
}
