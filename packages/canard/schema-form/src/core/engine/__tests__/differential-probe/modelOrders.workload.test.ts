// Exercise the model's discovery, departure, and report orders through the mounted engine.
import { expect, it } from 'vitest';

import { FormErrorCode } from '@/schema-form/errors';

import { startSceneRun } from '../../../__tests__/boundary-scenes/fixtures/utils/startSceneRun';
import { stepWithReports } from '../step-reference/stepWithReports';

it('observes the named supplier when two derived arrays exhaust their extents', () => {
  const schema = {
    type: 'object',
    properties: {
      x: {
        type: 'object',
        properties: {
          deep: {
            type: 'array',
            items: { type: 'number' },
            controls: { derived: '@.deep()' },
          },
        },
      },
      shallow: {
        type: 'array',
        items: { type: 'number' },
        controls: { derived: '@.shallow()' },
      },
    },
  };
  const context = () => {
    let deep = 0;
    let shallow = 0;
    return {
      deep: () => Array.from({ length: ++deep }, () => 0),
      shallow: () => Array.from({ length: ++shallow }, () => 0),
    };
  };
  const engine = startSceneRun({ schema, context: context() }, {});
  expect(engine.thrownErrors).toEqual([`load ${FormErrorCode.BudgetExceeded}`]);
  const reference = stepWithReports(schema, undefined, {
    kind: 'load',
    value: {},
    context: context(),
  });
  expect(
    engine.reports.map(({ code, path, details }) => ({
      code,
      path,
      cause: details?.cause,
      members: details?.members,
    })),
  ).toEqual(
    reference.reports.map((report) =>
      report.kind === 'settlement' && report.error.kind === 'solve'
        ? {
            code: FormErrorCode.BudgetExceeded,
            path: '',
            cause: 'arrayExpansion',
            members: report.error.members.map(({ path }) => ({ path })),
          }
        : report,
    ),
  );
});
