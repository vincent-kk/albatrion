import { packageRoot } from '../../paths.mjs';
// The two arms use the same public actions. Only this file imports either interpreter.
import { join } from 'node:path';
import { isDeepStrictEqual as equal } from 'node:util';
const src = join(packageRoot, 'src/core');
const ref = join(src, 'engine/__tests__/step-reference');
const { step } = await import(ref + '/step.ts');
const { compileSchema } = await import(ref + '/compileSchema.ts');
const { readReferenceInactiveSources } = await import(ref + '/readReferenceInactiveSources.ts');
const { ajvConditionProvider } = await import(ref + '/ajvConditionProvider.ts');
const { buildFieldNodeTree } = await import(src + '/surface/utils/binding/buildFieldNodeTree.ts');
const { buildGraphInput } = await import(src + '/engine/processes/calculate/processes/prepare/utils/buildGraphInput.ts');
const { mountFieldNode } = await import(src + '/surface/utils/binding/mountFieldNode.ts');
const { applyAction } = await import(src + '/engine/__tests__/differential-probe/engine/applyAction.ts');
const { createTestValidator } = await import(src + '/__tests__/fixtures/createTestValidator.ts');
const switches = { conditionProvider: ajvConditionProvider() };
const validator = createTestValidator();

export function engines(schema, data, heldPaths = []) {
  const reports = [];
  const root = buildFieldNodeTree({
    jsonSchema: schema, defaultValue: structuredClone(data), validationMode: 0, validator,
    errorReporter: { hasConsumer: () => true, report: (r) => reports.push(r.code) },
  });
  let reference;
  let mounted = false;
  const held = new Map();
  let previous = new Map();
  let previousLists = new Map();
  const identity = { sharingChecks: 0, sharingMisses: 0, consecutive: [], lists: [] };

  function advance(op, copyOperation = structuredClone) {
    const reportStart = reports.length;
    let referenceInput;
    if (!mounted) mountFieldNode(root, undefined, undefined, { deferValidation: true });
    else if (op.kind === 'setHeld') {
      const {node,instance} = held.get(op.path);
      node.setValue(copyOperation(op).value);
      referenceInput = {...copyOperation(op),instance};
    } else applyAction(root, copyOperation(op));
    reference = step(schema, reference?.state, referenceInput ?? copyOperation(op), switches);
    if (!mounted)
      for (const path of heldPaths)
        held.set(path, {node:root.find(path),instance:reference.readings.get(path).instance});
    mounted = true;
    if (op.kind === 'setHeld') {
      const expected = reference.warnings?.includes('detached-write') ? ['SCHEMA_FORM_WARNING.DETACHED_NODE_WRITE'] : [];
      const observed = reports.splice(reportStart);
      if (!equal(observed,expected)) throw Error('Held write diagnostic ' + JSON.stringify({expected,observed}));
    }
    if (reference.error || reference.failures?.length || reports.some(code => !["SCHEMA_FORM_WARNING.TERMINAL_SUBTREE_KEY_IGNORED_FOR_FORM", "SCHEMA_FORM_WARNING.MISFIT"].includes(code)))
      throw Error('Engine diagnostic ' + JSON.stringify([reports, reference.error, reference.failures]));
    const listing = [...readReferenceInactiveSources(reference.readings)];
    const refLists = {};
    for (const [p, r] of reference.readings)
      if (r.isLive) refLists[p] = listing.filter(([q]) => q.startsWith(p + '/'));

    const next = new Map(), nextLists = new Map(), productLists = {};
    function visit(n) {
      if (!n.isActive) return;
      const list = n.inactiveValues ?? [];
      productLists[n.path] = list.map((e) => [e.path, e.value]);
      if (previousLists.has(n)) {
        const before = previousLists.get(n);
        identity.lists.push([n.path, before.every((e, i) => e === list[i]) && before.length === list.length, before === list]);
      }
      nextLists.set(n, list);
      for (const entry of list) {
        if (next.has(entry.path)) {
          identity.sharingChecks++;
          if (next.get(entry.path) !== entry) identity.sharingMisses++;
        } else {
          next.set(entry.path, entry);
          if (previous.has(entry.path)) {
            const old = previous.get(entry.path);
            identity.consecutive.push([entry.path, old.value, entry.value, old === entry]);
          }
        }
      }
      for (const child of n.children ?? []) visit(child);
    }
    visit(root);
    previous = next;
    previousLists = nextLists;
    return [
      { output: reference.readings.get('').output, lists: refLists },
      { output: root.outputValue, lists: productLists },
    ];
  }
  function watches(name: string) {
    const compiled = compileSchema(schema, switches.conditionProvider).properties.get(name);
    const referencePaths = compiled?.base.derived?.expression.paths;
    const edges = buildGraphInput(root.runtime.blueprint).root.layout().properties;
    const reads = edges.filter((edge) => edge.name === name).flatMap((edge) =>
      edge.contributions.flatMap((contribution) => [
        ...(contribution.watch ?? []),
        ...(contribution.derived?.expression.reads ?? []),
      ]),
    );
    const paths = reads.map((read) => {
      if ('context' in read) return '@';
      const steps = read.steps.map((key) => String(key).replaceAll('~', '~0').replaceAll('/', '~1'));
      if ('fromRoot' in read) return '/' + steps.join('/');
      const climb = read.climbSteps ? '../'.repeat(read.climbSteps) : './';
      return climb + steps.join('/');
    });
    return [referencePaths, [...new Set(paths)]];
  }
  return { advance, identity, reports, watches };
}
