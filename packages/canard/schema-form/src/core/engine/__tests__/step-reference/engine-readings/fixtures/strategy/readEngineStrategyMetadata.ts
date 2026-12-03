import { isDeepStrictEqual } from 'node:util';

import type { FieldNode } from '@/schema-form/core/surface';

import type { readEngineSettlement } from '../../../../fixtures/readEngineSettlement';
import { readPublicStrategySchema } from './readPublicStrategySchema';
import { readStrategyMetadata } from './readStrategyMetadata';
import type { StrategyMetadataPath } from './types';

/**
 * Compare the public schema with its local solved view and read committed callback metadata.
 * @param node - Live public occurrence.
 * @param record - Engine record of the same mount.
 * @param metadataPaths - Authored observations requested by the history.
 * @returns Metadata from the last successful commit at this lifetime.
 */
export function readEngineStrategyMetadata(
  node: FieldNode,
  record: ReturnType<typeof readEngineSettlement>,
  metadataPaths: readonly StrategyMetadataPath[],
) {
  const path = node.path;
  if (
    !metadataPaths.some((selection) =>
      typeof selection === 'string'
        ? selection === path
        : selection.terminalOptionAt === path,
    )
  )
    return {};
  const instance = record.instances.get(node);
  if (instance === undefined)
    throw new Error('Missing schema lifetime at ' + path);
  const committed = record.state.baseline.fields.get(instance);
  const published = (
    record.state.diagnostic ?? record.state.baseline
  ).fields.get(instance);
  if (!published) throw new Error('Missing public schema reading at ' + path);
  const effective =
    published.effectiveSchema?.schema ?? published.context.jsonSchema;
  if (!isDeepStrictEqual(readPublicStrategySchema(node), effective))
    throw new Error('Public schema differs from its solved reading at ' + path);
  return readStrategyMetadata(
    path,
    committed?.context.jsonSchema,
    metadataPaths,
  );
}
