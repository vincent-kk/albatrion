import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { captureBlueprintObservables } from '@/schema-form/core/__tests__/fixtures/captureBlueprintObservables';

import { expectLiteralConditionCapture } from '../../../../__tests__/fixtures/expectLiteralConditionCapture';
import { expectMixedBranchesCapture } from '../../../../__tests__/fixtures/expectMixedBranchesCapture';
import { expectOpenOptionsCapture } from '../../../../__tests__/fixtures/expectOpenOptionsCapture';
import { expectPieceWatchCapture } from '../../../../__tests__/fixtures/expectPieceWatchCapture';
import { expectRecursiveBlueprint } from '../../__tests__/fixtures/expectRecursiveBlueprint';
import { expectRecursiveList } from '../../__tests__/fixtures/expectRecursiveList';
import { readExpectedBlueprint } from '../../__tests__/fixtures/readExpectedBlueprint';
import {
  joinTargets,
  separateTargets,
} from '../../__tests__/fixtures/separateTargets';
import { blueprint } from '../../compile';
import type { BlueprintDiagnostic } from '../../../../structures/blueprint';
import type { BlueprintGate } from '../../../../structures/blueprint';
import type { BlueprintSchema } from '../../../../structures/blueprint';
import * as templateKeys from '../utils/references/getTemplateKey';

/** Pinned expectations include branch union diagnostics; stack addresses vary by runner. */
const head: {
  corpus: number;
  edges: number;
  cases: { label: string; schema: BlueprintSchema; expected: unknown }[];
} = JSON.parse(
  readFileSync(
    new URL('../../__tests__/fixtures/coldBindingHead.json', import.meta.url),
    'utf8',
  ),
);

afterEach(() => vi.restoreAllMocks());

describe('cold blueprint child declaration binding', () => {
  it('shares a referenced template and keeps an overlay and a recursive edge distinct', () => {
    const escapedName = 'quote"\\\n\ud800';
    const reused: BlueprintSchema = {
      type: 'object',
      $defs: {
        shared: {
          type: 'object',
          properties: { [escapedName]: { type: 'string' } },
        },
        recursive: {
          type: 'object',
          properties: {
            list: { type: 'array', items: { $ref: '#/$defs/recursive' } },
          },
        },
      },
      properties: {
        first: { $ref: '#/$defs/shared' },
        second: { $ref: '#/$defs/shared' },
        overlay: {
          $ref: '#/$defs/shared',
          allOf: [{ properties: { extra: { type: 'number' } } }],
        },
        recursion: { $ref: '#/$defs/recursive' },
      },
      allOf: [
        {
          controls: { active: true },
          properties: { gated: { $ref: '#/$defs/shared' } },
        },
        {
          controls: { active: false },
          properties: { gated: { $ref: '#/$defs/shared' } },
        },
      ],
    };
    const result = blueprint(reused);
    const [first, second, overlay, recursion] = result.root.childEntries;
    expect(first.node).toBe(second.node);
    expect(first.node.childEntries.map(({ name }) => name)).toEqual([
      escapedName,
    ]);
    expect(overlay.node).not.toBe(first.node);
    expect(overlay.node.childEntries.map(({ name }) => name)).toEqual([
      escapedName,
      'extra',
    ]);
    expect(recursion.node.childEntries[0].node.item).toBe(recursion.node);
  });

  it('preserves pinned structure, errors and warnings except the accepted open-options, literal-condition, fragment-watch and mixed-branch cases', () => {
    expect(head.corpus).toBe(14);
    expect(head.edges).toBe(45);
    expect(head.cases).toHaveLength(59);
    for (const sample of head.cases) {
      const schema = separateTargets(
        sample.label,
        structuredClone(sample.schema) as BlueprintSchema,
      );
      const before = structuredClone(schema);
      if (
        sample.label === '89C-03-edge-23' ||
        sample.label === '89C-03-edge-24'
      ) {
        expectRecursiveBlueprint(schema, true);
        expect(schema, sample.label).toEqual(before);
        continue;
      }
      if (sample.label === '89C-03-edge-25') {
        expectRecursiveList(schema, true);
        expect(schema, sample.label).toEqual(before);
        continue;
      }
      const diagnostics: BlueprintDiagnostic[] = [];
      let actual;
      try {
        actual = {
          graph: captureBlueprintObservables(
            blueprint(schema, { collect: (value) => diagnostics.push(value) }),
          ),
          diagnostics,
        };
      } catch (cause) {
        const error = cause as Error;
        actual = {
          error: {
            name: error.name,
            message: error.message,
            data: JSON.parse(JSON.stringify(error)),
          },
          diagnostics,
        };
      }
      if (sample.label === '89C-03-edge-28') expectOpenOptionsCapture(actual);
      else if (sample.label === '89C-03-edge-13') expectLiteralConditionCapture(actual);
      else if (sample.label === '89C-03-edge-36') expectPieceWatchCapture(actual);
      else if (sample.label === '89C-03-edge-12') expectMixedBranchesCapture(actual);
      else
        expect(
          joinTargets(
            sample.label,
            JSON.parse(
              JSON.stringify(actual, (key, value) =>
                key === 'stack' ? undefined : value,
              ),
            ),
          ),
          sample.label,
        ).toEqual(readExpectedBlueprint(sample.label, sample.expected));
      expect(schema, sample.label).toEqual(before);
    }
  });

  it('distinguishes relative gate positions and ordered owners with escaped authored names', () => {
    const original = templateKeys.getTemplateKey;
    let checked = false;
    vi.spyOn(templateKeys, 'getTemplateKey').mockImplementation(
      (context, inputs) => {
        if (checked) return original(context, inputs);
        checked = true;

        const owner: BlueprintGate = {
          kind: 'active',
          schemaPath: 'a,b',
          hostEdges: [],
          condition: true,
        };
        const gate: BlueprintGate = {
          kind: 'if',
          schemaPath: '#/quote"\\\n\ud800',
          hostEdges: [],
          condition: {},
          isNegated: true,
          appliesWhen: [owner, { ...owner, schemaPath: 'c' }],
        };
        const distinctOwners = {
          ...gate,
          appliesWhen: [
            { ...owner, schemaPath: 'a' },
            { ...owner, schemaPath: 'b,c' },
          ],
        };
        const keyFor = (gates: BlueprintGate[]) =>
          original(context, [{ ...inputs[0], gates }]).key;
        const gates = [gate, distinctOwners];
        const before = structuredClone(gates);
        const key = keyFor(gates);

        expect(keyFor(structuredClone(gates))).toBe(key);
        expect(keyFor([])).not.toBe(key);
        expect(keyFor([gate])).not.toBe(keyFor([distinctOwners]));
        expect(keyFor([distinctOwners, gate])).not.toBe(key);
        expect(keyFor([{ ...gate, hostEdges: ['property'] }])).not.toBe(
          keyFor([gate]),
        );
        expect(keyFor([{ ...gate, isNegated: false }])).not.toBe(
          keyFor([gate]),
        );
        expect(gates).toEqual(before);
        return original(context, inputs);
      },
    );
    blueprint({ type: 'string' });
    expect(checked).toBe(true);
  });

  it('counts declaration materializations and keeps every reachable declaration frozen', () => {
    const properties: Record<string, BlueprintSchema> = {};
    for (let index = 0; index < 25; index++)
      properties[`field_${index}`] = { type: 'string', default: '' + index };
    const frozen = vi.spyOn(Object, 'freeze');
    const result = blueprint({ type: 'object', properties });
    const declarations = frozen.mock.calls.filter(
      ([value]) =>
        value !== null && typeof value === 'object' && 'fragmentId' in value,
    );
    expect(result.nodes).toHaveLength(26);
    const reachable = result.nodes.flatMap((node) => [
      ...node.declarations,
      ...node.childEntries.flatMap((entry) => entry.declarations),
    ]);
    const distinct = reachable.filter(
      (value, index) => reachable.indexOf(value) === index,
    );
    expect(declarations).toHaveLength(distinct.length);
    for (const entry of result.root.childEntries) {
      expect(entry.declarations).toEqual(entry.node.declarations);
      expect(Object.isFrozen(entry.declarations)).toBe(true);
      expect(Object.isFrozen(entry.declarations[0])).toBe(true);
      expect(Object.isFrozen(entry.declarations[0].gates)).toBe(true);
    }
  });

  it('rebinds shared reference templates to the second host without mutating the first', () => {
    const result = blueprint({
      type: 'object',
      $defs: {
        shared: { type: 'object', properties: { leaf: { type: 'string' } } },
      },
      properties: {
        first: { $ref: '#/$defs/shared' },
        second: { $ref: '#/$defs/shared' },
      },
    });
    const [first, second] = result.root.childEntries;
    expect(first.node).toBe(second.node);
    expect(first.declarations[0].path).toBe('/first');
    expect(second.declarations[0].path).toBe('/second');
    expect(first.declarations[0].schemaPath).toBe('#/properties/first');
    expect(second.declarations[0].schemaPath).toBe('#/properties/second');
    expect(second.declarations).not.toBe(first.declarations);
    expect(Object.isFrozen(second.declarations)).toBe(true);
  });
});
