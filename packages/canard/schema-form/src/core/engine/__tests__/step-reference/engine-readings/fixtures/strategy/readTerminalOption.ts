import { hasOwnProperty } from '@winglet/common-utils/lib';

/**
 * Observe an effective terminal annotation independently of its strategy.
 * @param schema - Published schema at the occurrence.
 * @returns The own annotation, including an explicitly supplied undefined.
 */
export function readTerminalOption(schema: unknown) {
  if (!schema || typeof schema !== 'object' || !('options' in schema))
    return undefined;
  const { options } = schema;
  if (
    options &&
    typeof options === 'object' &&
    'terminal' in options &&
    hasOwnProperty(options, 'terminal')
  )
    return { terminal: options.terminal };
  return undefined;
}
