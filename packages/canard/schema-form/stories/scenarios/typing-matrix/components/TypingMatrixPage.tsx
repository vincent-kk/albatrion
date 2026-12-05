import { useLayoutEffect, useRef, useState } from 'react';

import { Form, type FormHandle, FormProvider } from '../../../../src';
import { ajvValidatorPlugin } from '../../../components/validator';
import { fixtures } from '../cells/fixtures';
import { createMatrix } from '../utils/createMatrix';
import { MatrixField } from './MatrixField';

/** The Chromium play can remount a cell in the existing Storybook canvas. */
export interface MatrixRoot extends HTMLDivElement {
  selectCell?: (id: string | null) => void;
}

/** One iframe document either provides the index or mounts exactly one cell. */
export function TypingMatrixPage() {
  const root = useRef<MatrixRoot>(null);
  const form = useRef<FormHandle>(null);
  const [cellId, setCellId] = useState(() =>
    new URLSearchParams(window.location.search).get('cell'),
  );
  const fixture = fixtures.find(({ cell }) => cell.id === cellId);
  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const errors: string[] = [];
    const consoleError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(' '));
      consoleError.apply(console, args);
    };
    const matrix = createMatrix(
      element,
      form,
      fixtures.map(({ cell }) => cell),
      fixture?.cell,
      errors,
    );
    window.__typingMatrix = matrix;
    element.selectCell = setCellId;
    return () => {
      void matrix.releaseFrames();
      console.error = consoleError;
      delete element.selectCell;
      if (window.__typingMatrix === matrix) delete window.__typingMatrix;
    };
  }, [fixture]);
  return (
    <div ref={root} data-typing-matrix>
      <h1>{fixture?.cell.title ?? 'Typing matrix'}</h1>
      {fixture ? (
        <FormProvider
          key={fixture.cell.id}
          validatorFactory={ajvValidatorPlugin}
        >
          <Form
            ref={form}
            jsonSchema={fixture.schema}
            defaultValue={fixture.defaultValue}
            FieldRenderer={MatrixField}
          />
        </FormProvider>
      ) : (
        <>
          {cellId && <p>Unknown cell: {cellId}</p>}
          <ul>
            {fixtures.map(({ cell }) => (
              <li key={cell.id}>
                <a
                  href={`?id=scenarios-typing-matrix--matrix&viewMode=story&cell=${encodeURIComponent(cell.id)}`}
                >
                  {cell.title}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
