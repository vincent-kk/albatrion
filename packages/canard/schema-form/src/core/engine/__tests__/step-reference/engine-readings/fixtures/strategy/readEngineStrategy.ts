import { getValue } from '@winglet/json/pointer';

import {
  type FieldNode,
  isFieldNodeDetached,
} from '@/schema-form/core/surface';

import { readPaths } from '../../../../differential-probe/engine/readPaths';
import { readEngineCheckpoint } from '../../../../fixtures/readEngineCheckpoint';
import { readEngineSettlement } from '../../../../fixtures/readEngineSettlement';
import { readEngineStrategyMetadata } from './readEngineStrategyMetadata';
import type { StrategyMetadataPath } from './types';

/**
 * Snapshot the live engine tree and retained values at a completed member.
 * @param root - Engine root after the load or a member of a write chain.
 * @param prior - Node-to-address relationships from the preceding reading.
 * @param epochs - Interaction epochs of those same live engine nodes.
 * @param interactionResets - Cleared instance paths from this boundary's published outcomes.
 * @param metadataPaths - Addresses with a comparable selected schema in both mounts.
 * @returns Comparable path rows and the current engine-only identity map.
 */
export function readEngineStrategy(
  root: FieldNode,
  prior: ReadonlyMap<FieldNode, string>,
  epochs: ReadonlyMap<FieldNode, number>,
  interactionResets: readonly string[],
  metadataPaths: readonly StrategyMetadataPath[] = [],
) {
  const checkpoint = readEngineCheckpoint(root);
  const record = readEngineSettlement(root);
  const paths = readPaths(root, checkpoint);
  const identities = new Map(prior);
  const interactionEpochs = new Map<FieldNode, number>();
  const observations = new Map<string, Record<string, unknown>>();
  const kept = new Map(
    root.inactiveValues.map(({ path, value }) => [path, value]),
  );
  for (const [path, { node, value, types, children }] of paths) {
    const solved = checkpoint.get(path);
    if (!solved) throw new Error('Missing committed reading at ' + path);
    if (
      !('__interactionEpoch__' in node) ||
      typeof node.__interactionEpoch__ !== 'number'
    )
      throw new Error('Missing interaction epoch at ' + path);
    const previousEpoch = epochs.get(node) ?? 0;
    if (node.__interactionEpoch__ < previousEpoch)
      throw new Error('Interaction epoch decreased at ' + path);
    interactionEpochs.set(node, node.__interactionEpoch__);
    identities.set(node, path);
    observations.set(path, {
      isLive: true,
      nodeType: node.type,
      types: node.type === 'virtual' ? [] : types,
      strategy: node.strategy,
      ...readEngineStrategyMetadata(node, record, metadataPaths),
      // A virtual group shares its constituents with the real parent.
      children: node.type === 'virtual' ? undefined : [...children].sort(),
      source: node.source,
      value,
      output: solved.output,
      pathOutput:
        path === '' ? root.outputValue : getValue(root.outputValue, path),
      isMisfit: node.isMisfit === true,
      previousPath: prior.get(node),
      attachments: solved.attachments,
      hasTakenDefault: solved.hasTakenDefault,
    });
  }
  for (const [path, value] of kept)
    observations.set(path, { isLive: false, keptSource: value });
  for (const node of prior.keys()) {
    const { path } = node;
    if (node.isActive || isFieldNodeDetached(node) || paths.has(path)) continue;
    observations.set(path, {
      ...observations.get(path),
      isLive: false,
      value: node.value,
    });
  }
  observations.set('', {
    ...observations.get(''),
    interactionResets,
  });
  return { paths, identities, observations, interactionEpochs };
}
