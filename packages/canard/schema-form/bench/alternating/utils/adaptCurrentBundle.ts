import type {
  ScenarioEngine,
  ScenarioNode,
} from '../../../src/core/engine/__tests__/scale-table/fixtures/scenarios/types';
import { materializeMountedValues } from '../../distEngine/loadDistEngine';

/** Current generation's exported node constructor and Form binding operations. */
export interface CurrentBundle {
  /** Construct a source tree without publishing its mount. */
  buildFieldNodeTree(props: {
    jsonSchema: Parameters<ScenarioEngine['create']>[0];
    defaultValue: unknown;
    context?: Readonly<Record<string, unknown>>;
    validationMode: number;
  }): ScenarioNode;
  /** Publish the node tree's initial load. */
  mountFieldNode(root: ScenarioNode): void;
  /** Adopt a new Form context and settle the resulting changes. */
  setContext?: ScenarioEngine['setContext'];
}

/**
 * Mount a current build through the same entry the Form binding uses.
 * @param bundle - Current-generation entry points
 * @param validationMode - Built bundle's ValidationMode.None
 * @returns Synchronous public write surface
 */
export function adaptCurrentBundle(
  bundle: CurrentBundle,
  validationMode: number,
): ScenarioEngine {
  return {
    create(jsonSchema, defaultValue, context) {
      const root = bundle.buildFieldNodeTree({
        jsonSchema,
        defaultValue,
        context,
        validationMode,
      });
      bundle.mountFieldNode(root);
      return materializeMountedValues(root);
    },
    setContext: bundle.setContext,
    writeBatch(root, members) {
      if (!root.batch) throw new Error('Synchronous batch is unavailable');
      root.batch(() => {
        for (const node of members) node.setValue(1);
      });
    },
  };
}
