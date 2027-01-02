import {
  type FC,
  type ReactElement,
  StrictMode,
  cloneElement,
  createRef,
  useState,
} from 'react';

import { act, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { isTruthy } from '@winglet/common-utils/filter';

import { registerScenarioHandle } from '@aileron/schema-form-scenarios';

import { registerPlugin } from '@/schema-form/app/plugin';
import {
  Form,
  type FormHandle,
  type FormProps,
} from '@/schema-form/components/Form';
import { type FieldNode, type ValidationIssue } from '@/schema-form/core';
import type { FormErrorRecord } from '@/schema-form/errors';
import {
  type FieldInputDefinition,
  type FieldInputProps,
} from '@/schema-form/types';
import { type JSONSchema } from '@/schema-form/types';

import { createRenderScenarioAdapter } from './helpers/createRenderScenarioAdapter';
import { createRenderValidator } from './helpers/createRenderValidator';
import { observeErrorSink } from './helpers/observeErrorSink';
import { settleValidation } from './helpers/settleValidation';

/** The shared harness observes settled node state and committed React DOM. */
export const setupValidatorPlugin = (): void => {
  registerPlugin({ validator: createRenderValidator() });
};

// ---------------------------------------------------------------------------
// Optional instrumented inputs (mount/identity tracking)
// ---------------------------------------------------------------------------

/**
 * Build type-aware instrumented FieldInput definitions that close over a
 * per-render mount map. Each input renders `data-mount={ordinal}` so tests can
 * detect a re-mount (ordinal increases) versus a re-render/reuse (unchanged).
 * Run instrument tests WITHOUT strictMode (StrictMode double-invokes mounts).
 */
const buildInstrumentedDefinitions = (
  mountMap: Map<string, number>,
): FieldInputDefinition[] => {
  const bump = (path: string) => {
    const next = (mountMap.get(path) ?? 0) + 1;
    mountMap.set(path, next);
    return next;
  };
  const Text: FC<FieldInputProps<any>> = (props) => {
    const [ordinal] = useState(() => bump(props.path));
    return (
      <input
        id={props.inputId}
        data-mount={ordinal}
        defaultValue={props.value?.toString() ?? ''}
        onChange={(event) => props.onChange?.(event.target.value)}
      />
    );
  };
  const Numeric: FC<FieldInputProps<any>> = (props) => {
    const [ordinal] = useState(() => bump(props.path));
    return (
      <input
        id={props.inputId}
        type="number"
        data-mount={ordinal}
        defaultValue={
          props.value == null ||
          (typeof props.value === 'number' && !Number.isFinite(props.value))
            ? undefined
            : props.value
        }
        onChange={(event) => props.onChange?.(event.target.valueAsNumber)}
      />
    );
  };
  const Check: FC<FieldInputProps<any>> = (props) => {
    const [ordinal] = useState(() => bump(props.path));
    return (
      <input
        id={props.inputId}
        type="checkbox"
        data-mount={ordinal}
        defaultChecked={props.value ?? undefined}
        onChange={(event) => props.onChange?.(event.target.checked)}
      />
    );
  };
  return [
    { test: { type: 'number' }, Component: Numeric },
    { test: { type: 'boolean' }, Component: Check },
    { test: { type: 'string' }, Component: Text },
  ];
};

// ---------------------------------------------------------------------------
// Harness
// ---------------------------------------------------------------------------

export interface RenderFormOptions extends Omit<FormProps, 'jsonSchema'> {
  /** Register the AJV validator plugin before rendering. */
  validator?: boolean;
  /** Wrap the form in `<React.StrictMode>` to surface subscribe-window races. */
  strictMode?: boolean;
  /**
   * Replace built-in inputs with instrumented ones exposing `data-mount`
   * ordinals (enables `mountOrdinal` / re-mount detection). String, number,
   * integer and boolean terminals are covered.
   */
  instrument?: boolean;
  /**
   * Wait for pending React work before returning (default true).
   * False skips this extra wait; the engine is already synchronously settled.
   */
  flushOnMount?: boolean;
  /** Milliseconds to drain on the initial mount flush (default 0). */
  initialFlushMs?: number;
}

export interface FormHarness {
  /** Imperative form handle (getValue / setValue / reset / validate / ...). */
  handle: FormHandle;
  /** Root DOM element of the rendered form. */
  container: HTMLElement;
  /** userEvent instance bound to this render. */
  user: ReturnType<typeof userEvent.setup>;
  /** Latest value reported through `onChange`. */
  lastValue: () => any;
  /** Every value `onChange` has reported, in order. */
  changeLog: () => any[];
  /** Ownerless host errors since mount, formatted for existing assertions. */
  caughtErrors: () => string[];
  /** Original ownerless error values from reportError, window, or console. */
  sinkErrors: () => unknown[];
  /** Form-owned records delivered through onError, separate from host failures. */
  errorRecords: () => FormErrorRecord[];
  unmount: () => void;

  // ---- DOM presence (by JSONPointer path; canonical [data-path] hook) ----
  /** The `[data-path]` element for an enabled node (mounted wrapper OR deferred placeholder), or null. */
  wrapper: (path: string) => HTMLElement | null;
  /** Whether a node's subtree is actually mounted (placeholders excluded). */
  exists: (path: string) => boolean;
  /** All node paths with a mounted subtree, in document order. */
  renderedPaths: () => string[];
  /** Whether a node currently renders as a virtualization placeholder (`data-deferred`). */
  deferred: (path: string) => boolean;
  /** All node paths currently deferred as placeholders, in document order. */
  deferredPaths: () => string[];

  // ---- DOM input values (terminal fields, by scoped id) ----
  /** The input/select element rendered for `path`, or null. */
  field: (path: string) => HTMLInputElement | HTMLSelectElement | null;
  /** `.value` of the field (empty string if absent). */
  value: (path: string) => string;
  /** `.checked` of a checkbox field. */
  checked: (path: string) => boolean;
  /** `data-mount` ordinal of an instrumented field (NaN if absent/uninstrumented). */
  mountOrdinal: (path: string) => number;
  /** Error text(s) currently shown in the DOM. */
  errorTexts: () => string[];

  // ---- node-tree queries ----
  /** Node at `path` via the form handle (null if not found). */
  node: (path: string) => FieldNode | null;
  /** Current root value from the handle. */
  getValue: () => any;
  /** Current errors from the handle. */
  getErrors: () => readonly ValidationIssue[];
  /** Attached files map (for file-upload scenarios). */
  attachedFilesMap: () => ReturnType<FormHandle['getAttachedFilesMap']>;

  // ---- user interactions (real DOM events via userEvent) ----
  /** Clear then type `text` into a text/number field. */
  type: (path: string, text: string) => Promise<void>;
  /** Clear a field. */
  clear: (path: string) => Promise<void>;
  /** Select an option in a <select> field. */
  selectOption: (path: string, value: string) => Promise<void>;
  /** Toggle a checkbox field. */
  toggle: (path: string) => Promise<void>;
  /** Click the "add item" button of the array at `arrayPath`. */
  addItem: (arrayPath: string) => Promise<void>;
  /** Click the "remove item" button for item `index` of the array. */
  removeItem: (arrayPath: string, index: number) => Promise<void>;

  // ---- programmatic ----
  /**
   * Set the whole form value synchronously and wait for the React commit.
   */
  setValue: (value: any, option?: number) => Promise<void>;
  /** Load current Form props synchronously, then wait for commit reconciliation. */
  reset: () => Promise<void>;
  /** Re-render the same Form with a new context prop and drain its effects. */
  rerenderContext: (
    context: Readonly<Record<string, unknown>>,
  ) => Promise<void>;
  validate: () => Promise<readonly ValidationIssue[]>;

  // ---- async draining ----
  /** Wait for pending React effects, validation, or virtualization work. */
  flush: (ms?: number) => Promise<void>;
}

const byId = (
  container: HTMLElement,
  path: string,
): HTMLInputElement | HTMLSelectElement | null =>
  Array.from(
    container.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      'input[id], select[id], textarea[id]',
    ),
  ).find((element) => element.closest('[data-path]')?.getAttribute('data-path') === path || element.id === path) ??
  null;

const byPath = (container: HTMLElement, path: string): HTMLElement | null =>
  container.querySelector(`[data-path="${path}"]`);

/**
 * Find the rendered container of an array node so add/remove buttons can be
 * scoped to it. Climbs from the array's `[data-path]` wrapper to its fieldset,
 * falling back to the wrapper (or whole container) for a single-array form.
 */
const arrayScope = (container: HTMLElement, arrayPath: string): HTMLElement => {
  const wrap = byPath(container, arrayPath);
  if (!wrap) return container;
  return (wrap.querySelector('fieldset') as HTMLElement | null) ?? wrap;
};

export const renderForm = async (
  jsonSchema: JSONSchema,
  options: RenderFormOptions = {},
): Promise<FormHarness> => {
  const {
    validator,
    strictMode,
    instrument,
    flushOnMount = true,
    initialFlushMs = 0,
    onChange,
    onError,
    fieldInputDefinitions,
    ...formProps
  } = options;
  if (validator) setupValidatorPlugin();

  const ref = createRef<FormHandle>();
  const user = userEvent.setup();
  const changes: any[] = [];
  const sink = observeErrorSink();
  const records: FormErrorRecord[] = [];
  const mountMap = new Map<string, number>();

  const defs: FieldInputDefinition[] = [
    ...(fieldInputDefinitions ?? []),
    ...(instrument ? buildInstrumentedDefinitions(mountMap) : []),
  ];

  const form = (
    <Form
      ref={ref}
      jsonSchema={jsonSchema}
      onChange={(value: any) => {
        changes.push(value);
        onChange?.(value);
      }}
      onError={(record) => {
        records.push(record);
        onError?.(record);
      }}
      fieldInputDefinitions={defs.length ? defs : undefined}
      {...formProps}
    />
  );
  const element: ReactElement = strictMode ? (
    <StrictMode>{form}</StrictMode>
  ) : (
    form
  );

  let utils!: ReturnType<typeof render>;
  if (flushOnMount) {
    await act(async () => {
      utils = render(element);
    });
    await settleValidation(() => ref.current?.node);
    if (initialFlushMs > 0)
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, initialFlushMs));
      });
  } else {
    // Skip the extra host wait while retaining the settled engine snapshot.
    act(() => {
      utils = render(element);
    });
  }

  const container = utils.container;

  const flush = async (ms = 0) => {
    await settleValidation(() => ref.current?.node);
    if (ms > 0)
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, ms));
      });
  };

  let unregister = () => {};
  const harness: FormHarness = {
    handle: ref.current as FormHandle,
    container,
    user,
    rerenderContext: async (context) => {
      const next = cloneElement(form, { context });
      await act(async () => {
        utils.rerender(strictMode ? <StrictMode>{next}</StrictMode> : next);
      });
      await flush();
    },
    lastValue: () => changes[changes.length - 1],
    changeLog: () => changes.slice(),
    caughtErrors: () =>
      sink
        .errors()
        .map((error) =>
          error instanceof Error ? error.message : String(error),
        ),
    sinkErrors: sink.errors,
    errorRecords: () => records.slice(),
    unmount: () => {
      utils.unmount();
      unregister();
      sink.cleanup();
    },

    wrapper: (path) => byPath(container, path),
    exists: (path) =>
      container.querySelector(`[data-path="${path}"]:not([data-deferred])`) !==
      null,
    renderedPaths: () =>
      Array.from(
        container.querySelectorAll('[data-path]:not([data-deferred])'),
      ).map((innerElement) => (innerElement as HTMLElement).dataset.path ?? ''),
    deferred: (path) =>
      container.querySelector(`[data-path="${path}"][data-deferred]`) !== null,
    deferredPaths: () =>
      Array.from(container.querySelectorAll('[data-path][data-deferred]')).map(
        (innerElement) => (innerElement as HTMLElement).dataset.path ?? '',
      ),

    field: (path) => byId(container, path),
    value: (path) => {
      const innerElement = byId(container, path);
      return innerElement ? ((innerElement as HTMLInputElement).value ?? '') : '';
    },
    checked: (path) => {
      const innerElement = byId(container, path) as HTMLInputElement | null;
      return innerElement ? innerElement.checked : false;
    },
    mountOrdinal: (path) => {
      const innerElement = byId(container, path);
      const mountText = innerElement?.getAttribute('data-mount');
      return mountText == null ? NaN : Number(mountText);
    },
    errorTexts: () =>
      Array.from(container.querySelectorAll('em'))
        .map((innerElement) => innerElement.textContent?.trim() ?? '')
        .filter(isTruthy),

    node: (path) => ref.current?.findNode(path) ?? null,
    getValue: () => ref.current?.getValue(),
    getErrors: () => ref.current?.getErrors() ?? [],
    attachedFilesMap: () => ref.current!.getAttachedFilesMap(),

    type: async (path, text) => {
      const innerElement = byId(container, path);
      if (!innerElement) throw new Error(`type: no field at "${path}"`);
      await user.clear(innerElement);
      if (text !== '') await user.type(innerElement, text);
      await flush();
    },
    clear: async (path) => {
      const innerElement = byId(container, path);
      if (!innerElement) throw new Error(`clear: no field at "${path}"`);
      await user.clear(innerElement);
      await flush();
    },
    selectOption: async (path, optionValue) => {
      const innerElement = byId(container, path);
      if (!innerElement) throw new Error(`selectOption: no field at "${path}"`);
      await user.selectOptions(innerElement, optionValue);
      await flush();
    },
    toggle: async (path) => {
      const innerElement = byId(container, path);
      if (!innerElement) throw new Error(`toggle: no field at "${path}"`);
      await user.click(innerElement);
      await flush();
    },
    addItem: async (arrayPath) => {
      const scope = arrayScope(container, arrayPath);
      const button = within(scope).getAllByTitle('add item')[0];
      await user.click(button);
      await flush();
    },
    removeItem: async (arrayPath, index) => {
      const scope = arrayScope(container, arrayPath);
      const button = within(scope).getAllByTitle('remove item')[index];
      if (!button)
        throw new Error(
          `removeItem: no remove button #${index} in "${arrayPath}"`,
        );
      await user.click(button);
      await flush();
    },

    setValue: async (value, option) => {
      await act(async () => {
        ref.current!.setValue(value, option as any);
        await settleValidation(() => ref.current?.node);
      });
    },
    reset: async () => {
      await act(async () => {
        ref.current?.reset();
        await settleValidation(() => ref.current?.node);
      });
    },
    validate: async () => {
      let result: readonly ValidationIssue[] = [];
      await act(async () => {
        result = (await ref.current?.validate()) ?? [];
      });
      return result;
    },

    flush,
  };
  unregister = registerScenarioHandle(
    container,
    harness.handle,
    createRenderScenarioAdapter(harness),
  );
  return harness;
};
