import { useCallback } from 'react';

import { FORM_ERROR_ORIGIN_RENDER } from '@/schema-form/constants/formError';
import { EMPTY_STRING } from '@/schema-form/constants/textDelimiters';

import { useFormErrorContext } from './useFormErrorContext';

/** Return a stable callback for the explicit field path, or the root when omitted. */
export const useBoundaryReporter = (path?: string) => {
  const reporter = useFormErrorContext();
  return useCallback(
    (error: unknown, info: { componentStack?: string }) => {
      if (path === undefined) reporter?.drainPendingLoad?.();
      reporter?.capture(error, FORM_ERROR_ORIGIN_RENDER, info.componentStack ?? EMPTY_STRING, path);
    },
    [reporter, path],
  );
};
