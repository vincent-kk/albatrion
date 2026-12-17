import { readTerminalOption } from './readTerminalOption';
import type { StrategyMetadataPath } from './types';

/**
 * Select the schema observation requested at a live field's address.
 * @param path - Live field address.
 * @param schema - Effective schema exposed at the field.
 * @param metadataPaths - Addresses and schema observations requested by the history.
 * @returns The requested schema observation, or an empty row.
 */
export function readStrategyMetadata(
  path: string,
  schema: unknown,
  metadataPaths: readonly StrategyMetadataPath[],
) {
  for (const selection of metadataPaths) {
    if (selection === path) return { callbackSchema: schema };
    if (typeof selection !== 'string' && selection.terminalOptionAt === path)
      return { terminalOption: readTerminalOption(schema) };
  }
  return {};
}
