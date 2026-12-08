import type { FieldPath, InstanceId } from '../../../types/address';
import type { ModelValue } from '../../../types/modelData';
import type {
  FieldReading,
  HandlerContext,
  InjectAttachment,
  SolvedView,
} from '../../../types/solvedState';
import { makeReactionView } from './makeReactionView';

/**
 * Attach ordered test handlers to one live field in one immutable observation. The view holds a
 * parent reading and the root members, so the handler context read from it carries the context's
 * parent and root values and schemas; a `null` parent schema leaves the field without a parent,
 * as at the root, so the context's parent value and schema read `null`.
 * @param output - Published reading supplied to each handler.
 * @param handlers - Authored callbacks stored in their declaration order.
 * @param overrides - Optional metadata channels shared by the layer.
 * @param value - Local field value, which may differ from its published reading.
 * @param path - Bound data path of the source in this view.
 * @param destinationSchema - Optional schema declaring the return destination.
 * @returns The field reading and its attached authored declarations.
 */
export function makeInjectionView(
  output: ModelValue,
  handlers: readonly InjectAttachment['handler'][],
  overrides: Partial<HandlerContext> = {},
  value = output,
  path: FieldPath = ['source'],
  destinationSchema?: HandlerContext['rootJSONSchema'],
): SolvedView {
  const context: HandlerContext = {
    dataPath: '/source',
    schemaPath: '#/properties/source',
    jsonSchema: {},
    parentValue: { source: output },
    parentJSONSchema: {},
    rootValue: { source: output },
    rootJSONSchema:
      destinationSchema === undefined
        ? {}
        : { type: 'object', properties: { result: destinationSchema } },
    context: {},
    ...overrides,
  };
  const injects = handlers.map((handler, order) => ({
    rule: {
      instance: 1,
      declaration: String(order),
      schemaPath: `#/properties/source/allOf/${order}/controls/injectTo`,
    },
    order: [order],
    preorder: order,
    arrayPositions: [],
    handler,
    context,
  }));
  const reading: FieldReading = {
    instance: 1,
    // Reactions never read the selected template; publication does.
    template: 0,
    strategy: 'branch',
    path,
    rank: path.map((_token, index) => index),
    types: ['object'],
    value,
    output,
    flags: { visible: true, readOnly: false, disabled: false },
    injectDeclarations: injects.map(({ rule }) => rule.declaration),
    departure: {
      hasOwnSetting: false,
      declaration: 'source',
      reportingDeclaration: { id: 0, order: [] },
    },
    parent: context.parentJSONSchema === null ? undefined : 0,
    context,
  };
  const fields = new Map<InstanceId, FieldReading>();
  if (context.parentJSONSchema !== null)
    fields.set(0, {
      ...reading,
      instance: 0,
      parent: undefined,
      path: [],
      rank: [],
      value: context.parentValue,
      output: context.parentValue,
      injectDeclarations: [],
      context: {
        dataPath: '',
        schemaPath: '#',
        jsonSchema: context.parentJSONSchema,
      },
    });
  fields.set(1, reading);
  return makeReactionView({
    output: context.rootValue,
    context: context.context,
    rootJSONSchema: context.rootJSONSchema,
    fields,
    injects,
  });
}
