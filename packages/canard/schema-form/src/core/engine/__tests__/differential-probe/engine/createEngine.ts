import { clone } from '@winglet/common-utils/object';

import { createTestValidator } from '@/schema-form/core/__tests__/fixtures/createTestValidator';
import { blueprint } from '@/schema-form/core/engine/processes/compile';
import { FieldNodeEventType } from '@/schema-form/core/surface';
import type { FieldNode } from '@/schema-form/core/surface';
import { fieldNodeFactory } from '@/schema-form/core/surface/utils/fieldNodeFactory';
import type { FormErrorRecord } from '@/schema-form/errors';
import { isRenderTerminal } from '@/schema-form/helpers/schemaIdentity';

import type { ProbeForm } from '../types';

/** Synchronous engine delivery, with paths resolved while the listener runs. */
export interface EngineDelivery {
  /** Notifying occurrence. */
  node: FieldNode;
  /** Paths use the committed address at delivery time. */
  path: string;
  /** Public event bits. */
  type: number;
  /** Child membership reported by this notification, if any. */
  children?: readonly string[] | null;
  /** Public local value and output while an UpdateValue listener runs. */
  reading?: readonly [unknown, unknown];
}

/**
 * Build the Form binding with public observers before mount.
 * @param form - Authored form and initial context.
 * @param withValidator - Whether the mount supplies a schema predicate
 * @returns The public root and its delivery log.
 */
export function createEngine(form: ProbeForm, withValidator = true) {
  const reports: FormErrorRecord[] = [];
  const changes: unknown[] = [];
  const deliveries: EngineDelivery[] = [];
  const listeners = new Map<FieldNode, () => void>();
  const root = fieldNodeFactory(
    blueprint(form.schema, { isTerminal: isRenderTerminal }),
    {
      diagnostics: { status: 'stable' },
      context: clone(form.context),
      loadSnapshot: form.data,
      onChange: (value) => changes.push(clone(value)),
      errorReporter: {
        hasConsumer: () => true,
        report: (record) => reports.push(record),
      },
    },
    withValidator ? createTestValidator() : undefined,
  );
  return {
    root,
    reports,
    changes,
    deliveries,
    listeners,
    watch(node: FieldNode) {
      if (listeners.has(node)) return;
      listeners.set(
        node,
        node.subscribe(({ type }) => {
          deliveries.push({
            node,
            path: node.path,
            type,
            ...(type & FieldNodeEventType.UpdateChildren && {
              children: node.children?.map(({ path }) => path) ?? null,
            }),
            ...(type & FieldNodeEventType.UpdateValue && {
              reading: [clone(node.value), clone(node.outputValue)],
            }),
          });
        }),
      );
    },
  };
}
