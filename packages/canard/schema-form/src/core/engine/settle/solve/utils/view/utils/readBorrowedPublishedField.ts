import { isArray } from '@winglet/common-utils/filter';

import type { BlueprintExpression } from '../../../../../blueprint';
import type { InstanceId } from '../../../../types/address';
import type { FormContext } from '../../../../types/modelData';
import type { FieldReading } from '../../../../types/solvedState';
import { readOutput } from '../../../../utils/readings/readOutput';
import type { ProjectedField } from '../../../types/projectedField';
import { borrowedCheckpointReadings } from '../../projection/candidate/readings/borrowedCheckpointReadings';
import { findProjectedField } from '../../projection/findProjectedField';
import { appendInjectionReader } from '../appendInjectionReader';
import { canKeepScalarReading } from '../canKeepScalarReading';
import type { FlagEvaluator } from '../createFlagEvaluator';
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
 * @param root - Selected projection of this version
 * @param context - Current form context
 * @param fields - Version-local lookup for the parent reading
 * @param expressions - Compiled departure predicates owned by the blueprint
 * @param readFlag - Read a presentation invocation recorded in preorder
 * @param local - Whether the predecessor stores a locally reusable reading
 * @param selected - Exact reached occurrence when the native child coordinates can supply it
 * @returns The same observation as collecting this occurrence in preorder.
 */
export function readBorrowedPublishedField(
  prior: FieldReading,
  root: ProjectedField,
  context: FormContext,
  fields: ReadonlyMap<InstanceId, FieldReading>,
  expressions: ReadonlyMap<string, BlueprintExpression>,
  readFlag: FlagEvaluator['read'],
  local: boolean,
  selected?: ProjectedField,
): FieldReading {
  const pointer = prior.context.dataPath;
  const field = selected?.isLive && selected.pointer === pointer ? selected : findProjectedField(root, pointer);
  if (!field) throw new Error('Missing occurrence in certified publication interval');
  const parent = prior.parent === undefined ? undefined : fields.get(prior.parent);
  const parentOutput = parent?.localOutput;
  const itemIndex = field.source.path.at(-1);
  const output = field.template.kind === 'virtual' ? undefined : readOutput(root.output, pointer);
  const settings = readFieldSettings(field, undefined, undefined);
  if (local && (
    (borrowedCheckpointReadings.get(field) === prior && field.source.instance === prior.instance &&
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
      rootValue: root.output,
      rootJSONSchema: root.schema,
      context,
    },
  };
  appendInjectionReader(reading, readFieldAttachmentRecipes(prior));
  const witness = ViewRunSummaries.before(prior);
  if (witness) ViewRunSummaries.write(reading, witness);
  return retainLocalReading(reading);
}
