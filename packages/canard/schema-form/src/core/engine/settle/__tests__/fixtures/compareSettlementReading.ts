import { expect } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { readClearedInteractionPaths } from '../../../__tests__/fixtures/readClearedInteractionPaths';
import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { listFields } from '../../../__tests__/step-reference/listFields';
import type { Result, Schema } from '../../../__tests__/step-reference/types';
import type { SettlementOutcome } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';
import { isWithinTerminalSource } from '../../utils/sources/isWithinTerminalSource';
import { readInstalledSource } from '../../utils/sources/readInstalledSource';
import { readStorageTemplates } from '../../utils/sources/readStorageTemplates';
import { compareEffectiveSchema } from './compareEffectiveSchema';
import { compareOperationReports } from './compareOperationReports';
import { compareOwnedSources } from './compareOwnedSources';
import { compareSelectedSettings } from './compareSelectedSettings';
import { indexReferenceDeclarations } from './indexReferenceDeclarations';
import { readComparedSource } from './readComparedSource';

/**
 * Compare a completed operation from each interpreter without sharing their state; an address
 * with two live readings fails, as the model gives one field per address.
 * @param state - Mounted engine store after its own operation
 * @param actual - Engine outcome before the edge delivers reports
 * @param reference - Reference outcome on its independent history
 */
export function compareSettlementReading(
  state: SettlementState,
  actual: SettlementOutcome,
  reference: Result,
): void {
  if (actual.kind !== 'settled') throw Error('Expected a completed operation');
  expect(actual.published.output).toStrictEqual(
    reference.readings.get('')?.output,
  );
  compareOperationReports(actual, reference);
  const isDiagnostic = state.diagnostic !== undefined;
  expect(isDiagnostic, 'diagnostic endpoint').toBe(
    reference.state.failedReadings !== undefined,
  );
  const paths = [...actual.published.fields.values()].map(
    ({ context }) => context.dataPath,
  );
  expect(
    paths.filter((path, index) => paths.indexOf(path) !== index),
    'addresses with more than one live reading',
  ).toStrictEqual([]);
  const fields = new Map(
    [...actual.published.fields.values()].map((field) => [
      field.context.dataPath,
      field,
    ]),
  );
  const live = [...reference.readings].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toStrictEqual(
    live.map(([path]) => path).sort(),
  );
  const schema = state.blueprint.schema;
  if (!isPlainObject<Schema>(schema))
    throw Error('Reference comparison requires an authored record');
  const referenceFields = listFields(
    compileSchema(schema),
    reference.state.sources,
  );
  const referenceSlots = new Map(
    referenceFields.map(({ slot }) => [slot.instance, slot.id]),
  );
  const declarations = indexReferenceDeclarations(referenceFields);
  compareOwnedSources(state);
  for (const [path, reading] of live) {
    const field = fields.get(path);
    if (!field) throw Error('No live engine field at ' + path);
    expect(field.types, path).toStrictEqual(reading.types);
    expect(field.output, path).toStrictEqual(reading.output);
    expect(field.value, path + ' local reading').toStrictEqual(reading.value);
    expect(field.isMisfit === true, path + ' misfit').toBe(
      reading.isMisfit === true,
    );
    expect(field.hasTypeConflict, path + ' type conflict').toStrictEqual(
      reading.hasTypeConflict,
    );
    compareSelectedSettings(
      field,
      reading,
      isDiagnostic ? undefined : reference.state,
    );
    const installed =
      field.slot === undefined ? undefined : state.sources.get(field.slot);
    if (!isDiagnostic && installed)
      expect(installed.nodeType, path + ' source owner type').toBe(
        reading.nodeType,
      );
    expect(
      readComparedSource(state, field),
      path + ' live source',
    ).toStrictEqual(reading.keptSource);
  }
  const livePaths = new Map(
    live.map(([path, reading]) => [reading.instance, path]),
  );
  expect(
    readClearedInteractionPaths(
      actual.clearedInteractions,
      actual.published.fields,
    ),
    'cleared interaction flags',
  ).toStrictEqual(
    (reference.interactionResets ?? [])
      .map((instance) => livePaths.get(instance))
      .sort(),
  );
  const committedFields = isDiagnostic
    ? state.baseline.fields
    : actual.published.fields;
  const baseline = new Map(
    [...committedFields.values()].map((field) => [
      field.context.dataPath,
      field,
    ]),
  );
  for (const [path, reading] of reference.state.committed) {
    if (!reading.isLive) continue;
    const field = baseline.get(path);
    if (!field) throw Error('No committed engine binding at ' + path);
    if (isDiagnostic) {
      expect(field.types, path + ' committed types').toStrictEqual(
        reading.types,
      );
      compareSelectedSettings(field, reading, reference.state);
    }
    const callback = reference.state.committedCallbacks?.schemas.get(path);
    if (callback) compareEffectiveSchema(field, callback.jsonSchema, reading);
    const memory = state.memory.get(field.instance);
    const slot = referenceSlots.get(reading.instance);
    const formula =
      slot === undefined
        ? undefined
        : reference.state.memory.keys.get(slot)?.declaration;
    expect(field.settings?.derived, path + ' published derived settings').toBe(
      formula === undefined ? undefined : declarations.get(formula),
    );
    if (slot === undefined) continue;
    expect(memory?.hasTakenDefault === true, path).toBe(
      reference.state.memory.marks.has(slot),
    );
    const key = reference.state.memory.keys.get(slot);
    expect(memory?.derivedKey, path).toStrictEqual(
      key && {
        declaration: declarations.get(key.declaration),
        inputs: key.inputs,
      },
    );
    const selectedFormula = key && declarations.get(key.declaration);
    if (selectedFormula !== undefined)
      expect(field.settings?.derived, path + ' selected formula').toBe(
        selectedFormula,
      );
  }
  const inactive = new Map(
    [...state.sources.values()]
      .filter(
        (source) =>
          (source.instance === undefined ||
            !actual.published.fields.has(source.instance)) &&
          !isWithinTerminalSource(state.sources, source, actual.published),
      )
      .map((source) => [joinPointer(source.path.map(String)), source]),
  );
  for (const [path, source] of inactive)
    if (
      !fields.has(path) &&
      source.parentSlot !== undefined &&
      (source.value !== undefined || source.rawContainer !== undefined)
    )
      expect(
        reference.readings.get(path)?.isLive,
        path + ' inactive listing',
      ).toBe(false);
  for (const [path, reading] of reference.readings) {
    if (reading.isLive) continue;
    const source = inactive.get(path);
    const template = source && state.blueprint.nodes[source.template];
    expect(
      source?.rawContainer === 'object'
        ? source.object
        : source &&
            template &&
            readInstalledSource(
              state.sources,
              template,
              source,
              readStorageTemplates(state.blueprint.root, source.path),
            ),
      path,
    ).toStrictEqual(reading.keptSource);
  }
}
