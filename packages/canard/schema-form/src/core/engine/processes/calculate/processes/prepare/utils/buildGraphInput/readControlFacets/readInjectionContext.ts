import { cloneLite } from '@winglet/common-utils/object';
import { copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';

import type { CallbackSite } from '../../../../../structures/contract/types/calculator';
import { copyShownSchema } from './copyShownSchema';
import { installLazyCopy } from './installLazyCopy';

/**
 * Compose the eight public callback channels from the form the wave started with.
 * @param site - Schema facts and paths of the firing occurrence and parent.
 * @param schemaPath - The declaration that holds the handler. It applies while the handler runs, which the first declaration of
 * the field need not.
 * @returns The private callback context, or the original site for engines that supply only schema facts.
 */
export function readInjectionContext(site: CallbackSite, schemaPath: string) {
  const view = site.injectionView;
  if (!view) return site;
  const context = {
    dataPath: site.path,
    schemaPath,
    jsonSchema: undefined,
    parentValue: undefined,
    parentJSONSchema: undefined,
    rootValue: undefined,
    rootJSONSchema: undefined,
    context: cloneLite(view.context),
  };
  installLazyCopy(context, 'jsonSchema', () => copyShownSchema(site.self));
  installLazyCopy(context, 'parentValue', () => copyCallerInput(view.parentValue));
  const parent = site.parent;
  installLazyCopy(context, 'parentJSONSchema', () => parent ? copyShownSchema(parent) : null);
  installLazyCopy(context, 'rootValue', () => copyCallerInput(view.rootValue));
  installLazyCopy(context, 'rootJSONSchema', () => copyShownSchema(view.root));
  return context;
}
