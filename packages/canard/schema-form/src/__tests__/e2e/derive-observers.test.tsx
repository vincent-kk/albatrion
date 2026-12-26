import { act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { deriveScenarios, playScenario } from '@aileron/schema-form-scenarios';

import {
  type FieldInputProps,
  FieldNodeEventType,
  type JSONSchema,
} from '@/schema-form';

import { renderForm } from '../renderForm';

describe('LANDING-146 / LANDING-166 — committed reads and observer deliveries', () => {
  it('LANDING-146 batch parent reads see each settled updater write', async () => {
    const form = await renderForm(
      {
        type: 'object',
        properties: {
          count: { type: 'number' },
          doubled: { type: 'number', controls: { derived: '../count * 2' } },
        },
      },
      { defaultValue: { count: 1 } },
    );
    const reads: unknown[] = [];
    try {
      await act(async () => {
        form.handle.node!.batch(() => {
          form.node('/count')!.setValue((value: unknown) => Number(value) + 1);
          reads.push(form.getValue(), form.node('/count')!.parentNode!.value);
          form.node('/count')!.setValue((value: unknown) => Number(value) + 1);
          reads.push(form.getValue());
        });
      });
      expect(reads).toEqual([
        { count: 2, doubled: 4 },
        { count: 2, doubled: 4 },
        { count: 3, doubled: 6 },
      ]);
      expect(form.getValue()).toEqual({ count: 3, doubled: 6 });
      expect([form.value('/count'), form.value('/doubled')]).toEqual([
        '3',
        '6',
      ]);
    } finally {
      form.unmount();
    }
  });

  it('LANDING-166 watch observes the object created by an automatic child injection', async () => {
    const observed: unknown[] = [];
    let readParent: (() => unknown) | undefined;
    const parentReads: unknown[] = [];
    const Watch = ({ path, watchValues }: FieldInputProps) => {
      observed.push(watchValues);
      return <output id={path}>{JSON.stringify(watchValues)}</output>;
    };
    const form = await renderForm(
      {
        type: 'object',
        properties: {
          source: {
            type: 'string',
            controls: {
              inject: (value: unknown) => {
                if (readParent) parentReads.push(readParent());
                return { '../target/name': value };
              },
            },
          },
          target: {
            type: ['object', 'null'],
            properties: { name: { type: 'string' } },
          },
          observer: {
            type: 'string',
            controls: { watch: ['../target'] },
            presentation: { FieldInput: Watch },
          },
        },
      },
      { defaultValue: { source: 'A', target: null } },
    );
    try {
      await act(async () => {
        form.node('/target')!.setValue(null);
      });
      expect(form.node('/target')!.outputValue).toBeNull();
      readParent = () => form.node('/target')?.outputValue;
      observed.length = 0;
      await form.type('/source', 'B');
      // Clearing the input writes '' first, which makes the target an object whose empty output is left out.
      expect(parentReads).toEqual([null, undefined]);
      expect(form.node('/target')!.outputValue).toEqual({ name: 'B' });
      expect(form.value('/target/name')).toBe('B');
      expect(form.container.querySelector('output')?.textContent).toBe(
        '[{"name":"B"}]',
      );
    } finally {
      form.unmount();
    }
  });

  it('LANDING-030 derive budget keeps the settled form and reports once through onError', async () => {
    const scenario = deriveScenarios.find(
      ({ name }) => name === 'derive.feedback-budget',
    )!;
    const onError = vi.fn();
    const form = await renderForm(scenario.schema as JSONSchema, {
      defaultValue: scenario.initialValue,
      onError,
    });
    try {
      await playScenario(scenario, form.container);
      expect(form.getValue()).toEqual(scenario.initialValue);
      expect([form.value('/a'), form.value('/b')]).toEqual(['0', '0']);
      expect(
        onError.mock.calls.filter(
          ([record]) => record.code === 'SCHEMA_FORM_ERROR.BUDGET_EXCEEDED',
        ),
      ).toHaveLength(1);
    } finally {
      form.unmount();
    }
  });

  it('VALUE-021 equal-content writes do not emit phantom UpdateValue or watch deliveries (P-25)', async () => {
    const form = await renderForm(
      {
        type: 'object',
        properties: {
          source: { type: 'object', properties: { name: { type: 'string' } } },
          observer: { type: 'string', controls: { watch: ['../source'] } },
        },
      },
      { defaultValue: { source: { name: 'same' } } },
    );
    const deliveries = vi.fn();
    const watches = vi.fn();
    const unsubscribeValue = form.node('/source')!.subscribe((event) => {
      if (event.type & FieldNodeEventType.UpdateValue) deliveries(event);
    });
    const unsubscribeWatch = form.node('/observer')!.subscribe((event) => {
      if (event.type & FieldNodeEventType.UpdateControlledProperties)
        watches(event);
    });
    try {
      await form.setValue({ source: { name: 'same' } });
      expect(form.getValue()).toEqual({ source: { name: 'same' } });
      expect(deliveries).not.toHaveBeenCalled();
      expect(watches).not.toHaveBeenCalled();
    } finally {
      unsubscribeValue();
      unsubscribeWatch();
      form.unmount();
    }
  });
});
