import { expect } from 'vitest';

import { isArray } from '@winglet/common-utils/filter';

import { buildFieldNodeTree, mountFieldNode } from '../../../../../surface';
import { restateTypeConflicts } from '../../../fixtures/restateTypeConflicts';
import { restateVacantItems } from '../../../fixtures/restateVacantItems';
import { step } from '../../step';
import type { Kind, Reading, Result, Schema } from '../../types';

/** One expected reading after a load or write. */
type Expected = readonly [
  types: readonly Kind[],
  row: Reading['nodeType'],
  value: unknown,
  misfit?: true,
  replaces?: true,
];

/** One construction and settlement history for the tested property. */
export interface LiteralKindWitness {
  /** A short name for the kind-evidence form. */
  name: string;
  /** A complete form document. */
  schema: Schema;
  /** The caller's load source. */
  source: unknown;
  /** Observed field address, defaulting to the table's property x. */
  path?: string;
  /** Whether the retained source must survive the full history. */
  keepsSource?: true;
  /** Subsequent writes in operation order. */
  writes?: readonly { path: string; value: unknown }[];
  /** The accepted kinds, row and value after each operation. */
  expected: readonly Expected[];
  /**
   * The value after each operation in the engine, where no declaration with a type applies: it shows as it came, as in the
   * model. The reference reads it by the types that other declarations would bring.
   */
  engineValues?: readonly unknown[];
  /** Inferred nullability does not add a nullable keyword to the published schema. */
  engineTypes?: readonly Kind[];
}

/**
 * Compare construction and each settled reading, including node lifetime. The reference's array items are restated
 * first (`restateVacantItems`), as its fields with a type conflict are (`restateTypeConflicts`).
 * @param witness - A typed table row with one expectation per operation.
 */
export function compareLiteralKindHistory({
  schema,
  source,
  path = '/x',
  keepsSource,
  writes,
  expected,
  engineValues,
  engineTypes,
}: LiteralKindWitness): void {
  const root = buildFieldNodeTree({ jsonSchema: schema });
  const find = () => root.find(path);
  let handle: ReturnType<typeof find> | undefined;
  let instance: number | undefined;
  let result: Result | undefined;
  let firstEngineSource: unknown;
  let firstReferenceSource: unknown;
  const operations = [
    { kind: 'load' as const, value: source },
    ...(writes ?? []),
  ];
  for (const [index, operation] of operations.entries()) {
    result = step(schema, result?.state, operation);
    const reading = restateVacantItems(restateTypeConflicts(result.readings)).get(path);
    const apply = () => {
      if ('kind' in operation) mountFieldNode(root, operation.value);
      else root.find(operation.path)?.setValue(operation.value);
    };
    if (reading?.hasTypeConflict)
      expect(apply).toThrow('Active declarations conflict at ' + path);
    else apply();
    const node = find();
    if (!node || !reading) throw new Error('Expected a live field at ' + path);
    if (keepsSource) {
      if (index === 0) {
        firstEngineSource = node.source;
        firstReferenceSource = reading.keptSource;
      }
      expect(node.source).toEqual(firstEngineSource);
      expect(reading.keptSource).toEqual(firstReferenceSource);
    }
    const [types, row, local, isMisfit, doesReplace] = expected[index];
    expect(reading.isLive).toBe(true);
    expect([
      reading.types,
      reading.nodeType,
      reading.value,
      reading.isMisfit,
    ]).toEqual([types, row, local, isMisfit]);
    expect([node.type, node.value, node.isMisfit]).toEqual(
      engineValues
        ? [row, engineValues[index], false]
        : [row, local, isMisfit ?? false],
    );
    if (handle) expect(node !== handle).toBe(doesReplace ?? false);
    if (instance !== undefined)
      expect(reading.instance !== instance).toBe(doesReplace ?? false);
    handle = node;
    instance = reading.instance;
    const hint = node.jsonSchema;
    if (typeof hint === 'boolean')
      throw new Error('Expected an effective schema');
    const accepted = isArray(hint.type) ? [...hint.type] : [hint.type];
    if (hint.nullable && !accepted.includes('null')) accepted.push('null');
    expect(accepted).toEqual(engineTypes ?? types);
  }
}
