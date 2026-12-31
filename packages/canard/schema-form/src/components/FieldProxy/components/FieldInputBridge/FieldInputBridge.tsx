import type { ReactElement } from 'react';
import { memo, useCallback, useInsertionEffect, useMemo, useRef } from 'react';

import { isArray } from '@winglet/common-utils/filter';
import { useMemorize, useOnUnmount } from '@winglet/react-utils/hook';

import type { Nullable, Optional } from '@aileron/declare';

import { DISPLAY_CONTENT, NONE_ROLE } from '@/schema-form/constants/style';
import { FieldNodeState } from '@/schema-form/core';
import {
  type FieldNodeInputLifetime,
  SetValueOption,
  finishFieldNodeInput,
  isFieldNodeDetached,
  readFieldNodeInteractionEpoch,
  readFieldNodeOwnSchema,
  relayFieldNodeInput,
  writeFieldNodeInput,
} from '@/schema-form/core';
import { resolveFieldIdentifiers } from '@/schema-form/helpers/fieldId/resolveFieldIdentifiers';
import {
  useInputControlContext,
  useWorkspaceContext,
} from '@/schema-form/providers';
import { useExternalInputContext } from '@/schema-form/providers/ExternalFormContext';
import { useFieldLifecycleContext } from '@/schema-form/providers/FieldLifecycleContext';
import { useInputRendererContext } from '@/schema-form/providers/FieldRendererContext';
import { useLiveNode } from '@/schema-form/providers/RootNodeContext';
import type { JSONSchema, SetStateFnWithOptions } from '@/schema-form/types';

import { resolveRequired } from '../../utils/required/resolveRequired';
import { useChildFields } from './hooks/useChildFields';
import { useFieldInput } from './hooks/useFieldInput';
import { useFieldInputControl } from './hooks/useFieldInputControl';
import { useFieldLifecycle } from './hooks/useFieldLifecycle';
import { useTerminalChildren } from './hooks/useTerminalChildren';
import type { FieldInputBridgeProps } from './type';
import { readFieldInputGeneration } from './utils/readFieldInputGeneration';
import { readInputStrategy } from './utils/readInputStrategy';
import { resolveControlled } from './utils/resolveControlled';

/** State patch that marks the field touched after blur. */
const TOUCHED_STATE_PATCH = { [FieldNodeState.Touched]: true } as const;

/** Bind one input draft to the live node without treating typing as a caller refresh. */
export const FieldInputBridge = memo(
  ({
    node,
    unwrapped,
    onChangeRef,
    onFileAttachRef,
    overrideOnChangeRef,
    overrideOnFileAttachRef,
    overrideProps,
    PreferredFieldInput,
    NodeProxy,
  }: FieldInputBridgeProps): ReactElement | null => {
    const selected = useFieldInput(node, PreferredFieldInput !== null);
    const FieldInput = PreferredFieldInput || (selected && selected.Component);
    const formInputRenderer = useInputRendererContext();
    const { InputRenderer: externalInputRenderer, pluginManager } =
      useExternalInputContext();
    const InputRenderer =
      formInputRenderer ||
      externalInputRenderer ||
      pluginManager.InputRenderer ||
      null;
    const Frame = FieldInput && !unwrapped ? InputRenderer : null;
    const presentation = (readFieldNodeOwnSchema(node) as JSONSchema)
      .presentation;
    const inputProps = presentation?.FieldInputProps;
    const controlled = resolveControlled(
      PreferredFieldInput ? undefined : selected?.controlled,
      presentation?.controlled,
    );
    const strategy = readInputStrategy(node);
    const mountedChildren = useRef(0);
    const [terminalChildren, commitTerminalChildren] =
      useTerminalChildren(node);
    const [
      ChildFields,
      hydrationCommitRef,
      virtualizationManager,
      childValueRevision,
    ] = useChildFields(node, NodeProxy, mountedChildren, terminalChildren);
    const hasInputSelectionChanged =
      childValueRevision.node !== node ||
      childValueRevision.strategy !== strategy ||
      childValueRevision.input !== FieldInput ||
      childValueRevision.frame !== Frame ||
      childValueRevision.isControlled !== (controlled === true);
    const hasControlledSelectionChanged =
      hasInputSelectionChanged &&
      (childValueRevision.isControlled === true || controlled === true);
    if (hasInputSelectionChanged) {
      childValueRevision.node = node;
      childValueRevision.strategy = strategy;
      childValueRevision.input = FieldInput;
      childValueRevision.frame = Frame;
      childValueRevision.isControlled = controlled === true;
      childValueRevision.engineRefreshRevision = undefined;
    }
    const { attachedFilesMap, context, formId, inputPositions } =
      useWorkspaceContext();
    const identifiers = useMemo(
      () => resolveFieldIdentifiers(formId, node.path),
      [formId, node.path],
    );
    const attachmentOwner = useRef<{ container: Nullable<HTMLDivElement> }>({
      container: null,
    });
    const {
      readOnly: rootReadOnly,
      disabled: rootDisabled,
      committedLockRef,
    } = useInputControlContext();
    const isLive = useLiveNode(node);
    const selectionRef = useRef<FieldNodeInputLifetime>(null);
    const [
      ref,
      generation,
      handleCompositionStart,
      handleCompositionEnd,
      update,
      releaseComposition,
      isOwnRefreshHeld,
      deliveredValue,
      stageCompositionEmission,
    ] = useFieldInputControl(
      node,
      mountedChildren,
      controlled,
      childValueRevision,
      selectionRef,
      hasControlledSelectionChanged,
    );
    const lifecycle = useFieldLifecycleContext();
    const position = useFieldLifecycle(
      node,
      ref,
      commitTerminalChildren,
      releaseComposition,
      hydrationCommitRef,
      FieldInput ? virtualizationManager : null,
      FieldInput ? lifecycle : null,
      update,
      mountedChildren,
      childValueRevision,
      inputPositions,
      attachedFilesMap,
    );
    // Each committed container and input selection owns its callback lifetime.
    const selection = useMemorize<FieldNodeInputLifetime>(
      () => ({ active: false }),
      [FieldInput, position.epoch, controlled === true, generation],
    );
    useInsertionEffect(() => {
      selectionRef.current = selection;
      return () => {
        selectionRef.current = null;
      };
    }, [selection]);
    const blurLifetime = useMemorize(
      () => ({ isCommitted: false }),
      [FieldInput, position, controlled === true],
    );
    // Publish before child layout work while the position keeps its container ref.
    useInsertionEffect(() => {
      blurLifetime.isCommitted = true;
      return () => {
        blurLifetime.isCommitted = false;
      };
    }, [blurLifetime]);
    const accepts = useCallback(
      (acceptsOwnRefresh = false) =>
        selection.active &&
        strategy === readInputStrategy(node) &&
        isLive() &&
        (mountedChildren.current > 0 ||
          generation ===
            readFieldInputGeneration(node, controlled, childValueRevision) ||
          (acceptsOwnRefresh && isOwnRefreshHeld(selection))),
      [
        node,
        generation,
        strategy,
        isLive,
        selection,
        controlled,
        childValueRevision,
        mountedChildren,
        isOwnRefreshHeld,
      ],
    );
    const handleChange = useCallback<SetStateFnWithOptions<any>>(
      (value, option = SetValueOption.Overwrite) => {
        if (!node.isActive && isFieldNodeDetached(node))
          return writeFieldNodeInput(node, value, option, selection);
        if (
          !accepts(true) ||
          committedLockRef.current ||
          node.isReadOnly ||
          node.isDisabled
        )
          return;
        const onChange = onChangeRef.current || overrideOnChangeRef?.current;
        stageCompositionEmission(onChange ? undefined : value, selection);
        if (!onChange) writeFieldNodeInput(node, value, option, selection);
        else relayFieldNodeInput(node, value, option, onChange, selection);
      },
      [
        accepts,
        committedLockRef,
        node,
        onChangeRef,
        overrideOnChangeRef,
        selection,
        stageCompositionEmission,
      ],
    );
    const handleFileAttach = useCallback(
      (files: Optional<File | File[]>) => {
        if (
          !accepts() ||
          committedLockRef.current ||
          node.isReadOnly ||
          node.isDisabled
        )
          return;
        const onFileAttach =
          onFileAttachRef.current || overrideOnFileAttachRef?.current;
        if (onFileAttach) return onFileAttach(files);
        attachmentOwner.current.container = ref.current;
        attachedFilesMap.attach(
          attachmentOwner.current,
          node,
          files === undefined ? undefined : isArray(files) ? files : [files],
        );
      },
      [
        accepts,
        committedLockRef,
        node,
        onFileAttachRef,
        overrideOnFileAttachRef,
        attachedFilesMap,
        ref,
      ],
    );
    const requestId =
      useRef<ReturnType<typeof requestAnimationFrame>>(undefined);
    const handleFocus = useCallback(() => {
      if (requestId.current !== undefined)
        cancelAnimationFrame(requestId.current);
      requestId.current = undefined;
    }, []);
    const handleBlur = useCallback(() => {
      if (!accepts()) return;
      const interactionEpoch = readFieldNodeInteractionEpoch(node);
      const positionEpoch = position.epoch;
      finishFieldNodeInput(node);
      if (node.state[FieldNodeState.Touched]) return;
      requestId.current = requestAnimationFrame(() => {
        if (
          blurLifetime.isCommitted &&
          position.epoch === positionEpoch &&
          isLive() &&
          interactionEpoch === readFieldNodeInteractionEpoch(node) &&
          !node.state[FieldNodeState.Touched]
        )
          node.setState(TOUCHED_STATE_PATCH);
      });
    }, [accepts, blurLifetime, isLive, node, position]);
    useOnUnmount(() => {
      // Activity hiding runs this cleanup with the DOM still connected; unmount has removed it.
      if (!attachmentOwner.current.container?.isConnected)
        attachedFilesMap.detach(attachmentOwner.current);
      if (requestId.current !== undefined)
        cancelAnimationFrame(requestId.current);
    });
    if (!FieldInput) return null;
    const required = resolveRequired(
      overrideProps.required,
      presentation?.required,
      node.isRequired,
    );
    const readOnly =
      rootReadOnly ||
      node.isReadOnly ||
      !!inputProps?.readOnly ||
      !!overrideProps.readOnly;
    const disabled =
      rootDisabled ||
      node.isDisabled ||
      !!inputProps?.disabled ||
      !!overrideProps.disabled;
    const input = (
      <div
        ref={position.ref}
        role={NONE_ROLE}
        style={DISPLAY_CONTENT}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onCompositionStartCapture={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
      >
        <FieldInput
          placeholder={undefined}
          style={undefined}
          className={undefined}
          {...inputProps}
          {...overrideProps}
          focusRef={position.focusRef}
          value={deliveredValue}
          required={required}
          onChange={handleChange}
          onFileAttach={handleFileAttach}
          readOnly={readOnly}
          disabled={disabled}
          inputGeneration={generation}
          inputSelection={selection}
          jsonSchema={node.jsonSchema as JSONSchema}
          node={node}
          type={node.type}
          schemaType={node.schemaType}
          misfit={node.isMisfit}
          {...identifiers}
          name={node.name}
          path={node.path}
          nullable={node.isNullable}
          watchValues={node.watchValues}
          ChildFields={ChildFields}
          context={context}
        />
        {position.detector}
      </div>
    );
    return Frame ? (
      <Frame
        node={node}
        path={node.path}
        name={node.name}
        jsonSchema={node.jsonSchema}
        required={required}
        readOnly={readOnly}
        disabled={disabled}
        context={context}
      >
        {input}
      </Frame>
    ) : (
      input
    );
  },
);
