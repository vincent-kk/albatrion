import { setImmediate } from 'node:timers/promises';

import type {
  ScenarioEngine,
  ScenarioNode,
} from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/types';
import { materializeMountedValues } from '../../distEngine/loadDistEngine';
import { translateLegacySchema } from './translateLegacySchema';

/** 0.16.x node construction and the legacy batched write flag. */
export interface LegacyBundle {
  /** Build the context node passed to the 0.16.x Form factory. */
  contextNodeFactory?: (
    context: Readonly<Record<string, unknown>>,
  ) => ScenarioNode;
  /** Build and mount the legacy authored tree. */
  nodeFromJSONSchema(props: {
    jsonSchema: unknown;
    defaultValue: unknown;
    contextNode?: ScenarioNode;
    validationMode: number;
    onChange: () => void;
  }): ScenarioNode;
  /** Legacy internal flag used by the Form's folded writes. */
  legacyBatchOption?: number;
}

/**
 * Adapt 0.16.x controls, context and asynchronous settlement to the shared operations.
 * @param bundle - Entry points available in the legacy bundle
 * @param validationMode - Built bundle's ValidationMode.None
 * @returns Mounted legacy public surface and a deferred-work drain
 */
export function adaptLegacyBundle(
  bundle: LegacyBundle,
  validationMode: number,
): ScenarioEngine {
  const { contextNodeFactory, legacyBatchOption } = bundle;
  const schemas = new WeakMap<object, unknown>();
  return {
    create(schema, defaultValue, context) {
      let jsonSchema = schemas.get(schema);
      if (!jsonSchema) {
        jsonSchema = translateLegacySchema(schema);
        schemas.set(schema, jsonSchema);
      }
      const root = bundle.nodeFromJSONSchema({
        jsonSchema,
        defaultValue,
        ...(context &&
          contextNodeFactory && { contextNode: contextNodeFactory(context) }),
        validationMode,
        onChange: () => {},
      });
      return materializeMountedValues(root);
    },
    ...(contextNodeFactory && {
      setContext(root, context) {
        const node = root.find('@');
        if (!node)
          throw new Error('Legacy binding did not mount a context node');
        node.setValue(context);
      },
    }),
    ...(legacyBatchOption !== undefined && {
      writeBatch(_root, members) {
        for (const node of members) {
          const legacyNode = node as {
            setValue(value: number, option: number): void;
          };
          legacyNode.setValue(1, legacyBatchOption);
        }
      },
    }),
    settle: async () => {
      // Pending 0.16.x delivery and any cascaded microtasks finish before this turn.
      await setImmediate();
    },
  };
}
