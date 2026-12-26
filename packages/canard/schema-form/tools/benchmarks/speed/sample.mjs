import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';

import { classifyFailure } from './binding.mjs';
import { catalog, describeCell } from './catalog.mjs';
import { countNodes } from './fixtures.mjs';
import { digest } from './io.mjs';

/** Canonical value hashing keeps key order independent of the implementation. */
function encode(value) {
  return JSON.stringify(value, (_, item) => {
    if (typeof item === 'undefined') return { $undefined: true };
    if (item !== null && typeof item === 'object' && !Array.isArray(item))
      return Object.fromEntries(
        Object.entries(item).sort(([left], [right]) =>
          left.localeCompare(right),
        ),
      );
    return item;
  });
}

/** Count schema occurrences without counting metadata or unexpanded ref definitions. */
function countFields(schema) {
  return (
    1 +
    [
      ...Object.values(schema.properties ?? {}),
      ...(schema.prefixItems ?? []),
      ...(schema.allOf ?? []),
      ...(typeof schema.items === 'object' ? [schema.items] : []),
    ].reduce((total, child) => total + countFields(child), 0)
  );
}

/** Observe values bottom-up as the existing direct binding benchmark does. */
function materialize(root) {
  const visited = new Set();
  function read(node) {
    if (visited.has(node)) return;
    visited.add(node);
    for (const child of node.children ?? []) read(child.node ?? child);
    void node.value;
  }
  read(root);
  return root.outputValue;
}

/** Execute one fresh mount and check independent values and lifetime witnesses outside its timer. */
export async function sample(
  binding,
  cell,
  { verify = false, timed = false, counterexample = false } = {},
) {
  const { engine } = binding;
  const scenario = catalog[cell.id](cell.width, binding.injectKey);
  const errors = [];
  const cleanups = [];
  let phase = 'load';
  let ms = 0;
  let root;
  const capture = (error) => errors.push(error);
  process.on('uncaughtException', capture);
  process.on('unhandledRejection', capture);
  try {
    const validator = scenario.validation
      ? binding.createValidator()
      : undefined;
    const defaultValue =
      counterexample && !scenario.prepare
        ? {
            ...scenario.input.defaultValue,
            ...(cell.id === 'load' ? { amount: 2 } : { v0: 2 }),
          }
        : scenario.input.defaultValue;
    const props = {
      ...scenario.input,
      validator,
      defaultValue,
      validationMode: scenario.validation
        ? engine.ValidationMode.OnRequest
        : engine.ValidationMode.None,
      errorReporter: {
        hasConsumer: () => true,
        report: (record) => capture(record.error ?? new Error(record.message)),
      },
    };
    const prepare = () => {
      root = engine.buildFieldNodeTree(props);
      // The archived base takes a write option between the value and the settings.
      const writeOption = engine.mountFieldNode.length > 3 ? [undefined] : [];
      engine.mountFieldNode(root, undefined, ...writeOption, {
        deferValidation: true,
      });
      return materialize(root);
    };
    const previousRoot = scenario.reuseSchema ? (prepare(), root) : null;
    if (!scenario.prepare && timed) global.gc();
    const start = timed && !scenario.prepare ? performance.now() : 0;
    const mountedValue = prepare();
    if (timed && !scenario.prepare) ms = performance.now() - start;
    if (previousRoot)
      assert.notEqual(
        root,
        previousRoot,
        'Reused schema must have a fresh tree',
      );
    if (!verify && errors.length) throw errors[0];
    if (verify) {
      await setImmediate();
      if (errors.length) throw errors[0];
    }

    phase = 'prepare';
    const operation = await scenario.prepare?.({
      root,
      engine,
      validator,
      verify,
      subscribe: (node, listener) => cleanups.push(node.subscribe(listener)),
    });
    if (operation)
      assert.deepEqual(
        root.outputValue,
        scenario.before ?? scenario.input.defaultValue,
        'Prepared output',
      );
    const counter = globalThis.speedBindingCalls ?? 0;
    let returned;
    if (operation) {
      phase = 'operation';
      if (timed) global.gc();
      const steps = Array.isArray(operation.run)
        ? operation.run
        : [operation.run];
      if (!counterexample)
        for (const [index, run] of steps.entries()) {
          const started = timed ? performance.now() : 0;
          returned = scenario.validation ? await run() : run();
          if (timed) ms += performance.now() - started;
          if (index < steps.length - 1) operation.between?.();
        }
    }
    phase = 'observation';
    const value = operation ? root.outputValue : mountedValue;
    assert.deepEqual(value, scenario.expected, 'Committed output');
    if (operation?.observe)
      assert.deepEqual(
        operation.observe(returned),
        operation.witness,
        'Operation witness',
      );
    if (operation?.after)
      assert.deepEqual(
        operation.after(),
        operation.witness,
        'Reverse operation witness',
      );
    const calls = (globalThis.speedBindingCalls ?? 0) - counter;
    await setImmediate();
    if (errors.length) throw errors[0];
    const observationHash = verify
      ? digest(encode([value, operation?.witness]))
      : undefined;
    return {
      status: 'ok',
      ms,
      calls,
      observationHash,
      ...(verify && {
        ...describeCell(cell),
        fields: scenario.fields ?? countFields(scenario.input.jsonSchema),
        liveNodes: countNodes(root),
      }),
    };
  } catch (error) {
    await setImmediate();
    if (!errors.includes(error)) capture(error);
    const outcome = classifyFailure(engine, errors, phase);
    if (outcome.status !== 'invalid' || new Set(errors).size !== 1)
      return outcome;
    return {
      ...outcome,
      observed: error instanceof assert.AssertionError
        ? error.actual
        : { code: error.code ?? null, message: error.message },
      expected: error instanceof assert.AssertionError
        ? error.expected
        : scenario.expected,
    };
  } finally {
    for (const cleanup of cleanups.reverse()) cleanup();
    root = undefined;
    process.off('uncaughtException', capture);
    process.off('unhandledRejection', capture);
  }
}
