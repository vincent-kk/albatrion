import { getValue } from '@winglet/json/pointer';

import { indexReferenceSlots } from '../../../../fixtures/indexReferenceSlots';
import { readReferenceMarks } from '../../../../fixtures/readReferenceMarks';
import { listFields } from '../../../listFields';
import { readReferenceInactiveSources } from '../../../readReferenceInactiveSources';
import type { Result, Template } from '../../../types';
import { readReferenceAttachments } from './readReferenceAttachments';
import { readStrategyMetadata } from './readStrategyMetadata';
import type { StrategyMetadataPath } from './types';

/**
 * Snapshot the reference tree and kept source listings at a completed member.
 * @param result - Independent reference operation result.
 * @param prior - Reference instance-to-address relationships from the preceding reading.
 * @param template - Independent compilation of the same authored schema.
 * @param previousMarks - Default readings of the reference's last successful baseline.
 * @param metadataPaths - Addresses with a comparable selected schema in both mounts.
 * @returns Comparable path rows and the current reference-only identity map.
 */
export function readReferenceStrategy(
  result: Result,
  prior: ReadonlyMap<number, string>,
  template: Template,
  previousMarks: ReadonlyMap<number, boolean>,
  metadataPaths: readonly StrategyMetadataPath[] = [],
) {
  const identities = new Map(prior);
  const observations = new Map<string, Record<string, unknown>>();
  const fields = listFields(template, result.state.sources);
  const marks = result.state.failedReadings
    ? previousMarks
    : readReferenceMarks(result.state, indexReferenceSlots(fields));
  const attachments = readReferenceAttachments(fields);
  const output = result.readings.get('')?.output;
  const inactive = readReferenceInactiveSources(result.readings);
  const committedRecords = result.state.failedReadings
    ? new Set(
        [...result.state.committed.values()]
          .filter(({ isLive }) => isLive)
          .map(({ instance }) => instance),
      )
    : undefined;
  const committedPaths = new Map(
    [...result.state.committed]
      .filter(([, reading]) => reading.isLive)
      .map(([path, reading]) => [reading.instance, path]),
  );
  const children = new Map<string, string[]>();
  for (const [path, reading] of result.readings) {
    if (!reading.isLive || path === '') continue;
    const parent = path.slice(0, path.lastIndexOf('/'));
    const siblings = children.get(parent) ?? [];
    siblings.push(path);
    children.set(parent, siblings);
  }
  for (const [path, reading] of result.readings) {
    if (!reading.isLive) {
      const hasSource = inactive.has(path);
      const hasRecord =
        committedRecords?.has(reading.instance) && prior.has(reading.instance);
      if (hasSource || hasRecord)
        observations.set(path, {
          isLive: false,
          ...(hasSource && { keptSource: inactive.get(path) }),
          ...(hasRecord && { value: reading.value }),
        });
      continue;
    }
    identities.set(reading.instance, path);
    const committedPath = committedPaths.get(reading.instance);
    const mark = marks.get(reading.instance);
    if (committedPath !== undefined && mark === undefined)
      throw new Error('Missing committed reference mark at ' + path);
    observations.set(path, {
      isLive: true,
      nodeType: reading.nodeType,
      types: reading.nodeType === 'virtual' ? [] : reading.types,
      strategy: reading.strategy,
      ...readStrategyMetadata(
        path,
        committedPath === undefined
          ? undefined
          : result.state.committedCallbacks?.schemas.get(committedPath)
              ?.jsonSchema,
        metadataPaths,
      ),
      // The real parent carries these constituents in the child-list comparison.
      children:
        reading.nodeType === 'virtual'
          ? undefined
          : (children.get(path) ?? []).sort(),
      source: reading.keptSource,
      value: reading.value,
      output: reading.output,
      pathOutput: path === '' ? output : getValue(output, path),
      isMisfit: reading.isMisfit === true,
      previousPath: prior.get(reading.instance),
      attachments: (reading.handlers ?? []).map((id) => {
        const path = attachments.get(id);
        if (path === undefined)
          throw new Error('Missing reference handler declaration ' + id);
        return path;
      }),
      hasTakenDefault: mark ?? false,
    });
  }
  const cleared = new Set(result.interactionResets);
  observations.set('', {
    ...observations.get(''),
    interactionResets: [...result.readings]
      .filter(([, { isLive, instance }]) => isLive && cleared.has(instance))
      .map(([path]) => path)
      .sort(),
  });
  return { identities, observations, marks };
}
