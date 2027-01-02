import {
  Suspense,
  createRef,
  startTransition,
  useLayoutEffect,
  useState,
} from 'react';

import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  ErrorVisibility,
  FieldNodeState,
  type FieldRendererProps,
  Form,
  type FormHandle,
  FormProvider,
  ValidationMode,
} from '@/schema-form';

afterEach(cleanup);

const Renderer = ({ Input, path, errorVisible }: FieldRendererProps) => (
  <>
    <Input />
    <span data-testid={path} data-visible={String(errorVisible)} />
  </>
);
const schema = {
  type: 'object',
  properties: { a: { type: 'string' } },
} as const;
const errors = [{ dataPath: '/a', message: 'required' }];
const validator = { compile: () => () => [], compileGuard: () => () => true };

/** Mount a real Form and change only the two public policy props. */
const fixture = (
  formPolicy?: ErrorVisibility,
  providerPolicy?: ErrorVisibility,
) => {
  const ref = createRef<FormHandle>();
  const onStateChange = vi.fn();
  const element = () => (
    <FormProvider errorVisibility={providerPolicy}>
      <Form
        ref={ref}
        jsonSchema={schema}
        errors={errors}
        validationMode={ValidationMode.OnRequest}
        validatorFactory={validator}
        FieldRenderer={Renderer}
        errorVisibility={formPolicy}
        onStateChange={onStateChange}
      />
    </FormProvider>
  );
  const view = render(element());
  const root = ref.current!.node!;
  const input = view.container.querySelector('input');
  return {
    ref,
    view,
    root,
    input,
    onStateChange,
    visible: () =>
      view.getByTestId('/a').getAttribute('data-visible') === 'true',
    form(policy?: ErrorVisibility) {
      formPolicy = policy;
      view.rerender(element());
    },
    provider(policy?: ErrorVisibility) {
      providerPolicy = policy;
      view.rerender(element());
    },
  };
};

it('applies Form policy changes without replacing nodes, input, values or interaction state', () => {
  const mountedFixture = fixture(ErrorVisibility.Never);
  act(() => {
    mountedFixture.ref.current!.setValue({ a: 'edited' });
    mountedFixture.ref.current!.findNode('/a')!.setState({ [FieldNodeState.Edited]: true });
  });
  const state = mountedFixture.ref.current!.findNode('/a')!.state;
  const input = mountedFixture.view.container.querySelector('input');
  expect(mountedFixture.visible()).toBe(false);
  mountedFixture.form(ErrorVisibility.Always);
  expect(mountedFixture.visible()).toBe(true);
  mountedFixture.form(ErrorVisibility.Never);
  expect(mountedFixture.visible()).toBe(false);
  expect(mountedFixture.ref.current!.node).toBe(mountedFixture.root);
  expect(mountedFixture.view.container.querySelector('input')).toBe(input);
  expect(mountedFixture.ref.current!.getValue()).toEqual({ a: 'edited' });
  expect(mountedFixture.ref.current!.findNode('/a')!.state).toBe(state);
});

it('applies inherited FormProvider changes without remounting', () => {
  const mountedFixture = fixture(undefined, ErrorVisibility.Never);
  mountedFixture.provider(ErrorVisibility.Always);
  expect(mountedFixture.visible()).toBe(true);
  mountedFixture.provider(ErrorVisibility.Never);
  expect(mountedFixture.visible()).toBe(false);
  expect(mountedFixture.ref.current!.node).toBe(mountedFixture.root);
  expect(mountedFixture.view.container.querySelector('input')).toBe(mountedFixture.input);
});

it('reveal and reset use the latest base without validation or node-state writes', () => {
  const mountedFixture = fixture(ErrorVisibility.Never);
  const validate = vi.spyOn(mountedFixture.root, 'validate');
  const retained = mountedFixture.ref.current!;
  act(() => retained.revealErrors());
  expect(mountedFixture.visible()).toBe(true);
  act(() => retained.resetErrorVisibility());
  expect(mountedFixture.visible()).toBe(false);
  mountedFixture.form(ErrorVisibility.AfterTouch);
  act(() => retained.revealErrors());
  expect(mountedFixture.visible()).toBe(true);
  act(() => retained.resetErrorVisibility());
  expect(mountedFixture.visible()).toBe(false);
  mountedFixture.form(ErrorVisibility.Always);
  act(() => retained.revealErrors());
  act(() => retained.resetErrorVisibility());
  expect(mountedFixture.visible()).toBe(true);
  expect(validate).not.toHaveBeenCalled();
  expect(mountedFixture.onStateChange).not.toHaveBeenCalled();
  expect(mountedFixture.ref.current!.getErrors()).toEqual(errors);
});

it('same-value rerenders keep reveal; a committed base change clears it', () => {
  const mountedFixture = fixture(ErrorVisibility.Never);
  act(() => mountedFixture.ref.current!.revealErrors());
  mountedFixture.form(ErrorVisibility.Never);
  expect(mountedFixture.visible()).toBe(true);
  mountedFixture.form(ErrorVisibility.AfterTouch);
  expect(mountedFixture.visible()).toBe(false);
});

it('A to B to A cannot revive an earlier Form reveal', () => {
  const mountedFixture = fixture(ErrorVisibility.Never);
  act(() => mountedFixture.ref.current!.revealErrors());
  mountedFixture.form(ErrorVisibility.AfterEdit);
  expect(mountedFixture.visible()).toBe(false);
  mountedFixture.form(ErrorVisibility.Never);
  expect(mountedFixture.visible()).toBe(false);
});

it('a masked Provider change keeps reveal until the effective base changes', () => {
  const mountedFixture = fixture(ErrorVisibility.Never, ErrorVisibility.AfterEdit);
  act(() => mountedFixture.ref.current!.revealErrors());
  mountedFixture.provider(ErrorVisibility.AfterTouch);
  expect(mountedFixture.visible()).toBe(true);
  mountedFixture.form(undefined);
  expect(mountedFixture.visible()).toBe(false);
});

it('node false beats Form reveal; undefined inherits without clearing interaction flags', () => {
  const mountedFixture = fixture(ErrorVisibility.Never);
  const node = mountedFixture.ref.current!.findNode('/a')!;
  act(() =>
    node.setState({
      [FieldNodeState.ErrorVisibility]: false,
      [FieldNodeState.Edited]: true,
      [FieldNodeState.Touched]: true,
    }),
  );
  act(() => mountedFixture.ref.current!.revealErrors());
  expect(mountedFixture.visible()).toBe(false);
  act(() => node.setState({ [FieldNodeState.ErrorVisibility]: undefined }));
  expect(mountedFixture.visible()).toBe(true);
  expect(node.isEdited).toBe(true);
  expect(node.isTouched).toBe(true);
  act(() => mountedFixture.ref.current!.resetErrorVisibility());
  expect(mountedFixture.visible()).toBe(false);
  act(() => node.setState({ [FieldNodeState.ErrorVisibility]: true }));
  expect(mountedFixture.visible()).toBe(true);
});

it('reset and rebuild clear the Form reveal', () => {
  const mountedFixture = fixture(ErrorVisibility.Never);
  act(() => mountedFixture.ref.current!.revealErrors());
  act(() => mountedFixture.ref.current!.reset());
  expect(mountedFixture.visible()).toBe(false);
  act(() => mountedFixture.ref.current!.revealErrors());
  act(() => mountedFixture.ref.current!.rebuild());
  expect(mountedFixture.visible()).toBe(false);
});

it('a newly committed base never renders with the old reveal', () => {
  const seen: boolean[] = [];
  const ref = createRef<FormHandle>();
  const Probe = ({ errorVisible, Input }: FieldRendererProps) => {
    useLayoutEffect(() => {
      seen.push(errorVisible);
    });
    return <Input />;
  };
  const element = (policy: ErrorVisibility) => (
    <Form
      ref={ref}
      jsonSchema={{ type: 'string' }}
      validationMode={ValidationMode.OnRequest}
      validatorFactory={validator}
      FieldRenderer={Probe}
      errorVisibility={policy}
    />
  );
  const view = render(element(ErrorVisibility.Never));
  act(() => ref.current!.revealErrors());
  seen.length = 0;
  view.rerender(element(ErrorVisibility.AfterTouch));
  expect(seen.length).toBeGreaterThan(0);
  expect(seen).not.toContain(true);
});

it('an abandoned base-policy render leaves the committed reveal intact', () => {
  const ref = createRef<FormHandle>();
  let setPolicy!: (policy: ErrorVisibility) => void;
  const pending = new Promise<never>(() => undefined);
  const Suspend = ({ policy }: { policy: ErrorVisibility }) => {
    if (policy === ErrorVisibility.AfterTouch) throw pending;
    return null;
  };
  const Host = () => {
    const [policy, set] = useState(ErrorVisibility.Never);
    setPolicy = set;
    return (
      <>
        <Form
          ref={ref}
          jsonSchema={schema}
          FieldRenderer={Renderer}
          validatorFactory={validator}
          validationMode={ValidationMode.OnRequest}
          errorVisibility={policy}
        />
        <Suspend policy={policy} />
      </>
    );
  };
  const view = render(
    <Suspense fallback={<span>pending</span>}>
      <Host />
    </Suspense>,
  );
  act(() => ref.current!.revealErrors());
  act(() => startTransition(() => setPolicy(ErrorVisibility.AfterTouch)));
  expect(view.getByTestId('/a').getAttribute('data-visible')).toBe('true');
  act(() => setPolicy(ErrorVisibility.Never));
  expect(view.getByTestId('/a').getAttribute('data-visible')).toBe('true');
});
