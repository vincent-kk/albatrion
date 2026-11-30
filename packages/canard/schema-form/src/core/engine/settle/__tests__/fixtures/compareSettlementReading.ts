import { expect } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import { joinPointer } from '@/schema-form/helpers/jsonPointer';

import { compileSchema } from '../../../__tests__/step-reference/compileSchema';
import { listFields } from '../../../__tests__/step-reference/listFields';
import type { Result, Schema } from '../../../__tests__/step-reference/types';
import { indexReferenceDeclarations } from '../../solve/__tests__/reference/indexReferenceDeclarations';
import type { SettlementOutcome } from '../../types/operation';
import type { SettlementState } from '../../types/settlementState';
import { readInstalledSource } from '../../utils/operation/readInstalledSource';
import { compareOperationReports } from './compareOperationReports';

/**
 * Compare a completed operation from each interpreter without sharing their state.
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
  expect(actual.published.output).toEqual(reference.readings.get('')?.output);
  compareOperationReports(actual, reference);
  const fields = new Map(
    [...actual.published.fields.values()].map((field) => [
      field.context.dataPath,
      field,
    ]),
  );
  const live = [...reference.readings].filter(([, reading]) => reading.isLive);
  expect([...fields.keys()].sort()).toEqual(live.map(([path]) => path).sort());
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
  for (const [path, reading] of live) {
    const field = fields.get(path);
    expect(field?.types, path).toEqual(reading.types);
    expect(field?.output, path).toEqual(reading.output);
  }
  for (const [path, reading] of reference.state.committed) {
    if (!reading.isLive) continue;
    const field = [...state.baseline.fields.values()].find(
      (candidate) => candidate.context.dataPath === path,
    );
    if (!field) throw Error('No committed engine binding at ' + path);
    const memory = state.memory.get(field.instance);
    const slot = referenceSlots.get(reading.instance);
    if (slot === undefined) continue;
    expect(memory?.hasTakenDefault === true, path).toBe(
      reference.state.memory.marks.has(slot),
    );
    const key = reference.state.memory.keys.get(slot);
    expect(memory?.derivedKey, path).toEqual(
      key && {
        declaration: declarations.get(key.declaration),
        inputs: key.inputs,
      },
    );
  }
  const inactive = new Map(
    [...state.sources.values()]
      .filter(
        ({ instance }) =>
          instance === undefined || !actual.published.fields.has(instance),
      )
      .map((source) => [joinPointer(source.path.map(String)), source]),
  );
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
              state.baseline,
              template,
              source,
            ),
      path,
    ).toEqual(reading.keptSource);
  }
}
