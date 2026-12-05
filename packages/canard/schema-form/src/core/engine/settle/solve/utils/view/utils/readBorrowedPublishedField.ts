import { isArray } from '@winglet/common-utils/filter';

import type { InstanceId } from '../../../../types/address';
import type { FieldReading } from '../../../../types/solvedState';
import { readOutput } from '../../../../utils/readings/readOutput';
import { readPublicationField } from '../../projection/publication/readPublicationField';
import type { createBorrowedObservations } from './createBorrowedObservations';
import { appendInjectionReader } from '../appendInjectionReader';
import { canKeepScalarReading } from '../canKeepScalarReading';
import { readFieldAttachmentRecipes } from '../readFieldAttachmentRecipes';
import { readActiveGatedBranches } from '../readActiveGatedBranches';
import { readDepartureSettings } from '../readDepartureSettings';
import { readFieldSettings } from '../readFieldSettings';
import { readPresentationFlags } from '../readPresentationFlags';
import { retainLocalReading } from '../retainLocalReading';
import { ViewRunSummaries } from '../ViewRunSummaries';

/**
 * Rebind the reading of a certified occurrence to the requesting version.
 * @param prior - Reading with the same canonical identity and no reaction effects
 * @param observations - Data captured by native assembly of this version
 * @param fields - Current memoized readings used for the parent alias
 * @param local - Whether the preceding payload may be reused by the general path
 * @returns The same reading as collecting the occurrence in order.
 */
export function readBorrowedPublishedField(
  prior: FieldReading,
  observations: ReturnType<typeof createBorrowedObservations>,
  fields: ReadonlyMap<InstanceId, FieldReading>,
  local: boolean,
): FieldReading {
  const pointer = prior.context.dataPath;
  const captured = readPublicationField(observations.captures, pointer)?.live;
  if (!captured) throw new Error('Missing native observation in certified publication: ' + pointer);
  const { facts: field } = captured;
  const { expressions, readFlag, rootValue } = observations;
  const parent = prior.parent === undefined ? undefined : fields.get(prior.parent);
  const parentOutput = parent?.localOutput;
  const itemIndex = field.source.path.at(-1);
  const output = field.template.kind === 'virtual' ? undefined : readOutput(rootValue, pointer);
  const settings = readFieldSettings(field, undefined, undefined);
  if (local && (
    (captured.kept === prior && field.source.instance === prior.instance &&
      (!parent || (!isArray(parentOutput) && Object.is(parent.output, parentOutput)) || Object.is(prior.output, output))) ||
    canKeepScalarReading(prior, field, parent?.instance, output, settings, readFlag)
  )) return prior;
  const activeGatedBranches = readActiveGatedBranches(field.selected);
  const reading = {
    ...prior,
    path: field.source.path,
    rank: field.rank,
    types: field.types,
    effectiveSchema: field.effective,
    selectedDeclarationIds: field.selected.map(({ id }) => id),
    ...(activeGatedBranches && { activeGatedBranches }),
    settings,
    value: field.value,
    localOutput: field.output === undefined && typeof itemIndex === 'number' && isArray(parentOutput)
      ? parentOutput[itemIndex] : field.output,
    output,
    flags: readPresentationFlags(field, readFlag),
    departure: readDepartureSettings(field, expressions),
    context: {
      dataPath: pointer,
      schemaPath: field.schemaPath,
      jsonSchema: field.schema,
      parentValue: parent ? parent.output : null,
      parentJSONSchema: parent?.context.jsonSchema ?? null,
      rootValue: undefined,
      rootJSONSchema: field.schema,
      context: {},
    },
  };
  appendInjectionReader(reading, readFieldAttachmentRecipes(prior));
  const witness = ViewRunSummaries.before(prior);
  if (witness) ViewRunSummaries.write(reading, witness);
  return retainLocalReading(reading);
}
