import { cloneLite } from '@winglet/common-utils/object';
import { copyCallerInput } from '@/schema-form/core/engine/processes/calculate/structures/contract/utils/writes/copyCallerInput';

import type { CallbackSite, SchemaSite } from '../../../../../structures/contract/types/calculator';
import { readEffectiveSchema } from '../../../../reflect';
import { copyInjectionMetadata } from './copyInjectionMetadata';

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
  installLazyCopy(context, 'jsonSchema', () => copySchema(site.self));
  installLazyCopy(context, 'parentValue', () => copyCallerInput(view.parentValue));
  const parent = site.parent;
  installLazyCopy(context, 'parentJSONSchema', () => parent ? copySchema(parent) : null);
  installLazyCopy(context, 'rootValue', () => copyCallerInput(view.rootValue));
  installLazyCopy(context, 'rootJSONSchema', () => copySchema(view.root));
  return context;
}

/**
 * Isolate effective metadata and delegate callable leaves without sharing their mutable properties.
 * @param site - The field's selected schema facts.
 * @returns The callback's metadata copy.
 */
function copySchema(site: SchemaSite) {
  const { schema } = readEffectiveSchema(site);
  return copyInjectionMetadata(schema);
}

/**
 * Materialize a private, writable context channel when it is first read or replaced.
 * @param context - The callback's own context.
 * @param key - An initialized context key.
 * @param copy - Copies the channel from the frozen observation.
 */
function installLazyCopy(context: object, key: string, copy: () => unknown): void {
  const replace = (value: unknown) => {
    Object.defineProperty(context, key, { value, enumerable: true, writable: true, configurable: true });
    return value;
  };
  Object.defineProperty(context, key, { get: () => replace(copy()), set: replace, enumerable: true, configurable: true });
}
