import type { RenderResult } from '@testing-library/react';

import type { FormHandle } from '@/schema-form/components/Form';
import type { FormErrorRecord } from '@/schema-form/errors';

import type { createStrategyRenderJudge } from './createStrategyRenderJudge';

/**
 * Guard a real Form mount by the exact recorded construction difference.
 * @param judge - Exact comparisons for the selected fixture mode.
 * @param form - Render witness registered in the ledger.
 * @param ref - Handle reference published by a successful Form mount.
 * @param mount - Mount function invoking the actual React binding with its error observer.
 * @returns The view when the public engine permits the form.
 */
export function expectStrategyRenderConstruction(
  judge: ReturnType<typeof createStrategyRenderJudge>,
  form: string,
  ref: { readonly current: FormHandle | null },
  mount: (onError: (record: FormErrorRecord) => void) => RenderResult,
): RenderResult | undefined {
  const reports: FormErrorRecord[] = [];
  const view = mount((record) => reports.push(record));
  const errors = reports.filter(({ level }) => level === 'error');
  const path = String(
    errors[0]?.schemaPath ?? errors[0]?.details?.schemaPath ?? '#',
  );
  const construction = {
    mounted: ref.current?.node !== undefined,
    errors: errors.map(({ code, message, origin, details }) => ({
      code,
      message,
      origin,
      details,
    })),
  };
  judge(
    form,
    'construction',
    path,
    { construction },
    {
      construction: { mounted: true, errors: [] },
    },
  );
  return construction.mounted ? view : undefined;
}
