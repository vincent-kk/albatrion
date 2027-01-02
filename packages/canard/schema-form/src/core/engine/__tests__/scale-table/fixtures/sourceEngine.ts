import { nodeFromJSONSchema } from '../../../../../__tests__/fixtures/nodeFromJSONSchema';
import { setContext } from '../../../../surface/runtime/setContext';
import type { FieldNode } from '../../../../surface/type';
import { ValidationMode } from '../../../foundations/types/state';
import type { ScenarioEngine } from './scenarios/types';

/** Expose the source fixture at the same boundary as a frozen build. */
export const sourceEngine: ScenarioEngine = {
  create: (jsonSchema, defaultValue, context) =>
    nodeFromJSONSchema({
      jsonSchema,
      defaultValue,
      context,
      validationMode: ValidationMode.None,
    }),
  setContext: (root, context) => setContext(root as FieldNode, context),
  writeBatch: (root, members) => {
    root.batch!(() => {
      for (const node of members) node.setValue(1);
    });
  },
};
