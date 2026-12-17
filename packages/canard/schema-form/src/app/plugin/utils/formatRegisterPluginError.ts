import { map as mapArray } from '@winglet/common-utils/array';

import { createDivider, getErrorMessage } from '@/schema-form/helpers/error';
import { NEW_LINE } from '@/schema-form/constants/textDelimiters';

import type { SchemaFormPlugin } from '../type';

/**
 * Formats a structured error message for plugin registration failures.
 * @param plugin - The plugin that failed to register
 * @param error - The original error object
 */
export const formatRegisterPluginError = (
  plugin: SchemaFormPlugin,
  error: unknown,
): string => {
  const divider = createDivider();
  const errorMessage = getErrorMessage(error);

  const pluginFeatures: string[] = [];
  if (plugin.ErrorMessageRenderer) pluginFeatures.push('ErrorMessageRenderer');
  if (plugin.FieldRenderer) pluginFeatures.push('FieldRenderer');
  if (plugin.InputRenderer) pluginFeatures.push('InputRenderer');
  if (plugin.LabelRenderer) pluginFeatures.push('LabelRenderer');
  if (plugin.fieldInputDefinitions?.length)
    pluginFeatures.push('fieldInputDefinitions');
  if (plugin.validator) pluginFeatures.push('validator');
  if (plugin.formatError) pluginFeatures.push('formatError');

  const featuresSection =
    pluginFeatures.length > 0
      ? formatBulletList(pluginFeatures)
      : '  │    (none detected)';

  return `
Failed to register schema form plugin.

  ╭${divider}
  │  Plugin Features:
${featuresSection}
  ├${divider}
  │  Error:  ${errorMessage}
  ╰${divider}

The plugin could not be registered with the form system.
This may indicate a problem with the plugin's configuration
or a conflict with existing registered plugins.

How to fix:
  1. Check that the plugin exports are correctly structured:
     {
       renderKit?: { ... },
       fieldInputDefinitions?: [...],
       validator?: ValidatorFactory,
       formatError?: ErrorFormatter
     }

  2. Ensure the plugin is not already registered

  3. Verify there are no conflicts with existing plugins

  4. Check the error message above for specific details
`.trim();
};

/**
 * Creates a bullet list from items.
 * @param items - Items to list
 * @param prefix - Prefix for each line (default: the box line prefix `'  │    '`)
 * @param emptyMessage - Message when list is empty
 * @returns Formatted bullet list string
 */
const formatBulletList = (
  items: readonly (string | number)[],
  prefix = '  │    ',
  emptyMessage = '(none)',
): string => {
  if (items.length === 0) return `${prefix}${emptyMessage}`;
  return mapArray(items, (item) => `${prefix}• ${item}`).join(NEW_LINE);
};
