import { expect, it } from 'vitest';

import { isPlainObject } from '@winglet/common-utils/filter';

import { compileCondition } from '../../../__tests__/step-reference/compileCondition';
import { catalogue } from '../../../__tests__/step-reference/scene-comparison/catalogue';
import { sceneOperation } from '../../../__tests__/step-reference/scene-comparison/sceneOperation';
import { step } from '../../../__tests__/step-reference/step';
import type {
  Schema,
  Settlement,
  State,
} from '../../../__tests__/step-reference/types';
import { blueprint } from '../../../blueprint';
import { compareSettlementReading } from '../../__tests__/fixtures/compareSettlementReading';
import { operationInput } from '../../__tests__/fixtures/operationInput';
import { withoutCallableIdentity } from '../../__tests__/fixtures/withoutCallableIdentity';
import { operation as settle } from '../operation';
import { createSettlementState } from '../utils/state/createSettlementState';
import { observeRuleArguments } from './fixtures/observeRuleArguments';

it('replays all typed model requirements one independent operation at a time', () => {
  let forms = 0;
  let operations = 0;
  let callbacks = 0;
  const failures: unknown[] = [];
  for (const { file, scene } of catalogue) {
    if (
      !file.startsWith('requirements/') ||
      scene.validates ||
      !scene.modes.includes('sequential')
    )
      continue;
    const log: unknown[] = [];
    const authored =
      typeof scene.schema === 'function'
        ? scene.schema((value) => log.push(value))
        : scene.schema;
    if (!isPlainObject<Schema>(authored))
      throw new Error('Expected authored schema');
    const calls: Parameters<typeof observeRuleArguments>[1] = [];
    const schema = observeRuleArguments(authored, calls);
    let where = 'compile';
    try {
      const mounted = createSettlementState(blueprint(schema), {
        disableAutomaticWrites: false,
        unsetOnInactive: false,
        predicate: (condition, value) => compileCondition(condition)?.(value),
      });
      let prior: State | undefined;
      const referenceHeld = new Map<string, number | undefined>();
      const engineHeld = new Map<number, number>();
      const inputs: unknown[] = [];
      const original = {
        kind: 'load' as const,
        value: scene.load,
        context: scene.context,
      };
      const steps = scene.steps.filter(
        (next) => !('validate' in next || 'note' in next || 'close' in next),
      );
      for (let index = -1; index < steps.length; index++) {
        where = String(index);
        const operation: Settlement =
          index < 0
            ? original
            : sceneOperation(steps[index], referenceHeld, inputs);
        const reference = step(schema, prior, operation);
        const expected = calls.splice(0);
        const referenceLog = log.splice(0);
        const updaterInput = inputs.splice(0);
        const actual = settle(
          mounted,
          operationInput(
            operation,
            'instance' in operation
              ? engineHeld.get(operation.instance)
              : undefined,
          ),
        );
        expect(withoutCallableIdentity(calls.splice(0))).toEqual(
          withoutCallableIdentity(expected),
        );
        expect(log.splice(0)).toEqual(referenceLog);
        expect(inputs.splice(0)).toEqual(updaterInput);
        if (actual.kind === 'refused')
          expect(reference.warnings).toEqual(['detached-write']);
        else compareSettlementReading(mounted, actual, reference);
        if (index < 0 && actual.kind === 'settled') {
          for (const [name, path] of Object.entries(scene.hold ?? {})) {
            const ref = reference.readings.get(path)?.instance;
            const live = [...actual.published.fields.values()].find(
              (x) => x.context.dataPath === path,
            )?.instance;
            referenceHeld.set(name, ref);
            if (ref !== undefined && live !== undefined)
              engineHeld.set(ref, live);
          }
        }
        prior = reference.state;
        operations++;
        callbacks += expected.length;
      }
      forms++;
    } catch (err) {
      failures.push([scene.id, where, String(err)]);
    }
  }
  console.log(
    'REQUIREMENTS_COMPARISON',
    JSON.stringify({ forms, operations, callbacks, failures }),
  );
  expect(failures).toEqual([]);
}, 180_000);
