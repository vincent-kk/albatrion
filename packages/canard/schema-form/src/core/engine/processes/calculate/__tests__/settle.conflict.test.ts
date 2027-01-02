import { describe, expect, it } from 'vitest';

import {
  FieldNodeWriteKind,
  WriteOption,
} from '@/schema-form/core/engine/foundations/types/value';

import { createTestTree } from '../../../__tests__/fixtures/createTestTree';
import { settleFieldNodeMount as loadFieldNodeAtMount } from '../processes/translate';
import { hasRetainedSlotOwnSource } from './fixtures/readRetainedSlotSource';
import { writeSettlementFixture as writeFieldNode } from '../../../__tests__/fixtures/writeSettlementFixture';

// filid:contract settle-gates-conflicts
describe('shared declaration conflicts', () => {
  it.each([
    {
      label: 'A: reordered union members',
      left: ['string', 'number'],
      right: ['number', 'string'],
      conflict: false,
      partial: false,
      types: ['string', 'number'],
    },
    {
      label: 'B: nullable and non-nullable string',
      left: ['null', 'string'],
      right: 'string',
      conflict: false,
      partial: false,
      types: ['string'],
    },
    {
      label: 'C: different union folds',
      left: ['string', 'number'],
      right: ['string', 'boolean'],
      conflict: false,
      partial: false,
      types: ['string'],
    },
    {
      label: 'D: different scalar folds',
      left: 'number',
      right: 'string',
      conflict: true,
      partial: false,
      types: null,
    },
    {
      label: 'E: identical string folds',
      left: 'string',
      right: 'string',
      conflict: false,
      partial: false,
      types: ['string'],
    },
    {
      label: 'A with a rejected same-fold declaration',
      left: ['string', 'number'],
      right: ['number', 'string'],
      conflict: false,
      partial: true,
      types: ['string', 'number'],
    },
    {
      label: 'B with a rejected same-fold declaration',
      left: ['null', 'string'],
      right: 'string',
      conflict: false,
      partial: true,
      types: ['string'],
    },
  ])('$label', ({ left, right, conflict, partial, types }) => {
    const { root, blueprint } = createTestTree({
      type: 'object',
      properties: { enabled: { type: 'boolean' } },
      allOf: [
        {
          controls: { active: './enabled' },
          properties: { shared: { type: left } },
        },
        {
          controls: { active: './enabled' },
          properties: { shared: { type: right } },
        },
        ...(partial
          ? [
              {
                controls: { active: 'false' },
                properties: { shared: { type: left } },
              },
            ]
          : []),
      ],
    });
    loadFieldNodeAtMount(root, { enabled: false });
    expect(root.__childrenByName__?.shared).toBeUndefined();
    expect(root.runtime.diagnostics.status).toBe('stable');

    let caught: unknown;
    try {
      writeFieldNode(
        root.__childrenByName__!.enabled,
        true,
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      );
    } catch (error) {
      caught = error;
    }

    expect(
      root.children?.filter((child) => child.name === 'shared'),
    ).toHaveLength(1);
    const row = root.__childrenByName__!.shared.blueprintNode;
    expect(row.isNullable).toBe(false);
    // The right type takes null from the row, which then inherits the template.
    expect(left.includes('null') ? Object.getPrototypeOf(row) : row).toBe(
      blueprint.root.childEntries.find((entry) => entry.name === 'shared')
        ?.node,
    );
    expect(root.__childrenByName__?.enabled?.source).toBe(true);
    expect(caught === undefined ? undefined : String(caught)).toBe(
      conflict ? 'SCHEMA_FORM_ERROR: Active declarations conflict at /shared' : undefined,
    );
    expect(root.runtime.diagnostics.status).toBe(conflict ? 'degraded' : 'stable');
    const effective = root.__childrenByName__?.shared?.__schema__;
    expect(effective?.hasTypeConflict).toBe(conflict);
    if (types) {
      const schema = effective?.schema;
      expect(
        schema && typeof schema === 'object' ? [schema.type].flat() : [],
      ).toEqual(types);
    }
  });

  it('29C-03 commits derive, fill, and an exit with an empty type intersection', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        first: { type: 'boolean' },
        second: { type: 'boolean' },
        stay: { type: 'boolean' },
        source: { type: 'string' },
        target: { type: 'string', controls: { derived: '../source' } },
        filled: {
          type: 'string',
          default: 'F',
          controls: { active: '../first' },
        },
        departed: {
          type: 'string',
          controls: { active: '../stay' },
        },
      },
      allOf: [
        {
          controls: { active: './first' },
          properties: {
            shared: { type: 'number' },
          },
        },
        {
          controls: { active: './second' },
          properties: {
            shared: { type: 'string' },
          },
        },
      ],
    });
    loadFieldNodeAtMount(
      root,
      {
        first: false,
        second: false,
        stay: true,
        source: 'A',
        departed: 'held',
      },
    );
    expect(root.runtime.diagnostics.status).toBe('stable');
    expect(root.__childrenByName__?.target?.source).toBe('A');
    expect(root.__childrenByName__?.filled).toBeUndefined();
    expect(root.__childrenByName__?.departed?.source).toBe('held');

    let caught: unknown;
    try {
      writeFieldNode(
        root,
        { first: true, second: true, stay: false, source: 'B' },
        FieldNodeWriteKind.CallerPartial,
        WriteOption.Merge,
      );
    } catch (error) {
      caught = error;
    }
    expect(String(caught)).toBe(
      'SCHEMA_FORM_ERROR: Active declarations conflict at /shared',
    );
    expect(root.__childrenByName__?.shared?.__schema__.hasTypeConflict).toBe(
      true,
    );
    expect(root.__childrenByName__?.target?.source).toBe('B');
    expect(root.__childrenByName__?.filled?.source).toBe('F');
    expect(root.__childrenByName__?.departed).toBeUndefined();
    expect(hasRetainedSlotOwnSource(root, '/departed', 'string')).toBe(true);
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'sharedConflict',
    });
  });

  it('26C-05 commits the source with a type conflict mark and reports the conflict', () => {
    const { root } = createTestTree({
      type: 'object',
      properties: {
        value: { type: 'number' },
      },
      if: {},
      then: { properties: { value: { type: 'string' } } },
    });
    expect(() =>
      writeFieldNode(
        root,
        { enabled: true, value: 3 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow('Active declarations conflict');
    expect(root.source).toEqual({ enabled: true });
    expect(root.extras).toEqual({ enabled: true });
    expect(root.__childrenByName__?.value?.source).toBe(3);
    expect(root.__childrenByName__?.value?.__schema__.hasTypeConflict).toBe(
      true,
    );
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'sharedConflict',
    });
  });

  it('26C-05 reports an empty gated type intersection on the reading and as a conflict', () => {
    const { root } = createTestTree({
      type: 'object',
      allOf: [
        {
          controls: { active: 'true' },
          properties: { shared: { type: 'number' } },
        },
        {
          controls: { active: 'true' },
          properties: { shared: { type: 'string' } },
        },
      ],
    });
    expect(() =>
      writeFieldNode(
        root,
        { shared: 1 },
        FieldNodeWriteKind.CallerReplace,
        WriteOption.Overwrite,
      ),
    ).toThrow('Active declarations conflict');
    expect(root.__childrenByName__?.shared?.__schema__.hasTypeConflict).toBe(
      true,
    );
    expect(root.runtime.diagnostics).toMatchObject({
      status: 'degraded',
      cause: 'sharedConflict',
    });
  });
});
