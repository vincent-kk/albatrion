import { isArray } from '@winglet/common-utils/filter';

import { appendSegment, readFormattedPointerSegment } from '@/schema-form/helpers/jsonPointer';

import { OccurrenceFlag } from '../../projection/candidate/rows/CheckpointRow';
import type { CheckpointRow } from '../../projection/candidate/rows/CheckpointRow';
import { readBorrowedFieldFacts } from './readBorrowedFieldFacts';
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
import { sameIdentityContainer } from '../../identity/sameIdentityContainer';

/**
 * Where a rebuilt borrowed reading takes each property (rule R, design section 4). Every property of FieldReading has
 * a place here: one without a place makes `UnplacedReadingProperty` non-empty and the function's return type
 * unsatisfiable, so it fails to typecheck.
 */
const borrowedReadingProperties = {
  /** From the borrowed facts: the row, its native inputs and the selection. */
  facts: ['path', 'rank', 'types', 'effectiveSchema', 'selectedDeclarationIds', 'activeGatedBranches', 'settings', 'flags',
    'departure', 'strategy', 'canEditArray', 'arrayTemplate', 'isRequired', 'hasSplitLayout', 'isMisfit', 'hasTypeConflict',
    'hasChildLayout', 'layoutSource'],
  /** From this Solve's captures and root output. */
  captures: ['value', 'localOutput', 'output'],
  /** Built per view. */
  view: ['context', 'injectDeclarations'],
  /** The occurrence's identity, carried from the prior reading: a change invalidates the row (proposition 4). */
  occurrence: ['instance', 'slot', 'parent', 'template', 'selectedTemplate', 'entry', 'isArrayBranch', 'typeConflictSchemaPath'],
  /** Carried from the prior reading through the facts under proposition 5; such a reading is never kept. */
  terminal: ['terminalSource'],
} as const satisfies Record<string, readonly (keyof FieldReading)[]>;

/** A FieldReading property with no place in borrowedReadingProperties; never, while the list is complete. */
type UnplacedReadingProperty = Exclude<
  keyof FieldReading, (typeof borrowedReadingProperties)[keyof typeof borrowedReadingProperties][number]
>;

/**
 * Rebind the reading of a certified occurrence to the requesting version.
 * @param prior - Reading with the same canonical identity and no reaction effects
 * @param observations - Data captured by native assembly of this version
 * @param fields - Current memoized readings used for the parent alias
 * @param local - Whether the preceding payload may be reused by the general path
 * @param row - Current immutable occurrence supplying the observation metadata
 * @returns The same reading as collecting the occurrence in order.
 */
export function readBorrowedPublishedField(
  prior: FieldReading,
  observations: ReturnType<typeof createBorrowedObservations>,
  fields: ReadonlyMap<InstanceId, FieldReading>,
  local: boolean,
  row: CheckpointRow,
): FieldReading & ([UnplacedReadingProperty] extends [never] ? unknown : { readonly unplaced: UnplacedReadingProperty }) {
  const pointer = prior.context.dataPath;
  const capturedField = readPublicationField(observations.captures, pointer);
  const captured = capturedField?.local;
  const { expressions, rootValue } = observations;
  const parent = prior.parent === undefined ? undefined : fields.get(prior.parent);
  const parentOutput = parent?.localOutput;
  const name = row.address.path.at(-1);
  const output = row.template.kind === 'virtual' ? undefined : readOutput(rootValue, pointer);
  const position = output === undefined && parent && name !== undefined ? appendSegment('', name) : undefined;
  const positionalOutput = position === undefined ? output : readOutput(parentOutput, position);
  const localValue = positionalOutput === undefined && position !== undefined
    ? readOutput(parent?.value, position) : positionalOutput;
  const value = captured ? captured.value : localValue;
  const localOutput = captured
    ? captured.localOutput === undefined && typeof name === 'number' && isArray(parentOutput)
      ? Object.is(capturedField?.position, parentOutput[name]) ? capturedField?.position : parentOutput[name]
      : captured.localOutput
    : localValue;
  const reusesTypes = sameIdentityContainer(row.nativeTypes, prior.types);
  if (local && reusesTypes && sameIdentityContainer(row.nativeRank, prior.rank) &&
    !prior.terminalSource && !(row.flags & OccurrenceFlag.Closing) &&
    !observations.affectedFlags?.has(prior.instance) &&
    row.source?.instance === prior.instance &&
    !!(row.flags & OccurrenceFlag.ScalarReading) && !(row.flags & OccurrenceFlag.RequiresProjection) &&
    Object.is(value, prior.value) && Object.is(localOutput, prior.localOutput) &&
    (!parent || (!isArray(parentOutput) && Object.is(parent.output, parentOutput)) || Object.is(prior.output, output)))
    return prior;
  const field = readBorrowedFieldFacts(row, prior, value, captured ? captured.localOutput : localValue);
  const settings = readFieldSettings(field, row.formula?.value, undefined, prior.settings);
  const cells = observations.flags.get(String(prior.instance))?.attempts;
  const readFlag: typeof observations.readFlag = (schemaPath, host, declaration) =>
    observations.readFlag(schemaPath, host, declaration) ?? cells?.find(({ facet, control }) =>
      field.facets[facet] === declaration && readFormattedPointerSegment(schemaPath, -1) === control)?.proof?.result;
  if (local && canKeepScalarReading(prior, field, parent?.instance, output, settings, readFlag)) return prior;
  const activeGatedBranches = readActiveGatedBranches(field.selected);
  // Rule R: every property in one explicit list (borrowedReadingProperties), present exactly as a native reading has it.
  const reading = {
    instance: prior.instance,
    slot: prior.slot,
    template: prior.template,
    ...(prior.selectedTemplate && { selectedTemplate: prior.selectedTemplate }),
    ...(field.terminalSource && { terminalSource: field.terminalSource }),
    entry: prior.entry,
    effectiveSchema: field.effective,
    parent: prior.parent,
    path: field.source.path,
    types: field.types,
    ...(field.isMisfit && { isMisfit: true as const }),
    ...(field.hasTypeConflict && { hasTypeConflict: true as const }),
    ...(prior.typeConflictSchemaPath !== undefined && { typeConflictSchemaPath: prior.typeConflictSchemaPath }),
    ...(prior.isArrayBranch && { isArrayBranch: true as const }),
    ...(field.hasChildLayout && { hasChildLayout: true as const }),
    ...(field.canEditArray && { canEditArray: true as const }),
    ...(field.arrayTemplate !== undefined && { arrayTemplate: field.arrayTemplate }),
    ...(field.isRequired && { isRequired: true as const }),
    ...(field.hasSplitLayout && { hasSplitLayout: true as const, layoutSource: field.held }),
    rank: field.rank,
    selectedDeclarationIds: field.selected.map(({ id }) => id),
    ...(activeGatedBranches && { activeGatedBranches }),
    settings,
    value: field.value,
    localOutput,
    output,
    flags: readPresentationFlags(field, readFlag),
    strategy: field.strategy,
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
