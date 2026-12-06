import type { DefaultWork } from './defaultWork';

/** Source replacements for the test build, keyed by exact producer path below settle. */
type Replacement = readonly [anchor: string, replacement: string];

/** Generate an expression that increments an armed counter without reading engine data. */
function count(counter: keyof DefaultWork, amount = '1'): string {
  return `(defaultMeasurement.current && (defaultMeasurement.current.${counter} += ${amount}))`;
}

/** Insert a count at the start of a loop body or just after a completed operation. */
function after(
  anchor: string,
  counter: keyof DefaultWork,
  amount?: string,
): Replacement {
  return [anchor, `${anchor}\n    ${count(counter, amount)};`];
}

/** Insert a count in the same branch immediately before an observed expression. */
function before(anchor: string, counter: keyof DefaultWork): Replacement {
  return [anchor, `${count(counter)};\n    ${anchor}`];
}

/** Every anchor must match once, so a moved producer cannot turn a counter into a silent zero. */
export const defaultWorkProbes: Readonly<
  Record<string, readonly Replacement[]>
> = {
  'solve/solve.ts': [
    [
      '=> calculateSolution(input, false);',
      `=> { ${count('solves')}; return calculateSolution(input, false); };`,
    ],
  ],
  'react/utils/defaults/selectDefault.ts': [
    [
      'view.defaultPlaces.filter((place) =>\n    isDefaultPending(',
      `view.defaultPlaces.filter((place) =>\n    (${count('candidateInspections')}, isDefaultPending(`,
    ],
    ['      load,\n    ),', '      load,\n    )),'],
    [
      '                    place.isEmpty &&\n                    isDefaultPending(place, baseline, defaultMarks, load),',
      `                    (${count('latentCandidateInspections')},
        place.isEmpty && isDefaultPending(place, baseline, defaultMarks, load)),`,
    ],
  ],
  'react/utils/defaults/buildDefaultWaits.ts': [
    [
      'for (const dependency of dependencies)\n    if',
      `for (const dependency of dependencies) {
        ${count('waitIncidences')};
        if`,
    ],
    ['      );\n\n  const waits', '      );\n  }\n\n  const waits'],
    after('waits.set(slot, prerequisites);', 'waitVertices'),
    after(
      'for (let depth = 0; depth <= path.length; depth++) {',
      'waitPrefixProbes',
    ),
    [
      'for (const parent of placesAt.get(address) ?? [])\n        prerequisites.add(parent);',
      `for (const parent of placesAt.get(address) ?? []) {
        ${count('waitIncidences')};
        prerequisites.add(parent);
      }`,
    ],
  ],
  'react/utils/defaults/chooseReadyDefault.ts': [
    [
      '.sort(compareReactionOrder)',
      `.sort((...args) => {
        ${count('comparatorCalls')};
        return compareReactionOrder(...args);
      })`,
    ],
    after(
      'const visited = new Set(waits.get(slot));',
      'closureSeedIncidences',
      'visited.size',
    ),
    [
      'for (const next of visited)\n      for (const prerequisite of waits.get(next) ?? [])\n        visited.add(prerequisite);',
      `for (const next of visited) {
        ${count('closureSteps')};
        for (const prerequisite of waits.get(next) ?? []) {
          ${count('closureEdgeVisits')};
          visited.add(prerequisite);
        }
      }`,
    ],
  ],
  'solve/utils/view/collectDefaultDependencies.ts': [
    [
      'latent.map((place) => ({',
      `latent.map((place) => (${count('dependencyAddressVisits')}, {`,
    ],
    after('for (const waiting of addresses) {', 'dependencyWaitingVisits'),
    [
      'equations.flatMap((equation, index) =>\n        (equation.kind',
      `equations.flatMap((equation, index) => (
        ${count('waitingEquationChecks')}, (equation.kind`,
    ],
    ['          : [],\n      ),', '          : []),\n      ),'],
    after('for (const index of upstream) {', 'dependencyUpstreamVisits'),
    after(
      'for (const predecessor of edges[index]) {',
      'dependencyPredecessorVisits',
    ),
    after(
      'for (const { place, pointer } of addresses) {',
      'defaultPairExaminations',
    ),
    after('for (const path of reads) {', 'dependencyReadTests'),
  ],
  'solve/utils/view/collectDefaultPlaces.ts': [
    after('for (const { field, carried } of pending) {', 'defaultPlaceVisits'),
    before('selected.push({', 'selectedPlacesCollected'),
    [
      'return { selected, latent: [...potential.values()], heldLoadFormulaSlots };',
      `const latent = [...potential.values()];
      ${count('latentPlacesCollected', 'latent.length')};
      return { selected, latent, heldLoadFormulaSlots };`,
    ],
  ],
  'solve/utils/view/captureDefaultProjection.ts': [
    after(
      'for (let index = pending.length - 1; index >= 0; index--) {',
      'capturedOccurrences',
    ),
  ],
  'operation/utils/load/recordDefaultProtection.ts': [
    [
      'load.scopes.findIndex((scope) => isWithinPath(scope, path));',
      `load.scopes.findIndex((scope) => {
        ${count('protectionScopesExamined')};
        return isWithinPath(scope, path);
      });`,
    ],
    ['defaults[scope] = writePath(', 'defaults[scope] = observeDefaultWrite('],
    [
      'return {\n    ...load,\n    defaults,',
      `${count('priorAnchorsCopied', 'load.anchors.length')};\n    return {\n    ...load,\n    defaults,`,
    ],
  ],
  'utils/loadProtection/readProtectedValue.ts': [
    [
      "origin.kind === 'default' && isWithinPath(source.path, path),",
      `(${count('protectionOwnershipTests')},
        origin.kind === 'default' && isWithinPath(source.path, path)),`,
    ],
  ],
  'utils/writes/writePath.ts': [
    [
      '    array[token] = next;',
      `    if (defaultMeasurement.isProtectionWrite)
        ${count('priorDefaultKeysCopied', 'Object.keys(array).length')};
      array[token] = next;`,
    ],
    [
      '  return { ...object, [token]: next };',
      `  if (defaultMeasurement.isProtectionWrite && defaultMeasurement.current) {
        defaultMeasurement.current.priorDefaultKeysCopied += Object.keys(object).length;
        for (const key of Object.getOwnPropertySymbols(object))
          if (Object.prototype.propertyIsEnumerable.call(object, key))
            defaultMeasurement.current.priorDefaultKeysCopied++;
      }
      return { ...object, [token]: next };`,
    ],
  ],
  'solve/utils/view/collectSolvedView.ts': [
    // Each Solve's view starts with no recorded visits, so a Solve that throws before counting leaks none.
    [
      '  let firstOpening: number | undefined;\n',
      `  let firstOpening: number | undefined;
  (globalThis as { __loadVisits__?: unknown[] }).__loadVisits__ = [];
`,
    ],
    // The load-type and load-strategy entries a Solve writes, as the general run's visits set them: each visited
    // non-virtual occurrence at or after the load start sets its type; it sets its strategy when it owns one and is
    // live or is its key's first occurrence there. The load start is known when the traversal ends (rule P4).
    [
      '    if (!field.isLive && field.template.kind !== \'virtual\')\n',
      `    if (defaultMeasurement.current && field.template.kind !== 'virtual')
      ((globalThis as { __loadVisits__?: unknown[] }).__loadVisits__ ??= []).push(
        [ordinal - 1, field.pointer, field.isLive, readSlotStrategy(source, field.strategy)]);
    if (!field.isLive && field.template.kind !== 'virtual')
`,
    ],
    [
      '    new LoadOccurrenceMap(() => occurrences.keys(), (key) => occurrences.readStrategy(key));\n',
      `    new LoadOccurrenceMap(() => occurrences.keys(), (key) => occurrences.readStrategy(key));
  {
    const visits = ((globalThis as { __loadVisits__?: [number, string, boolean, unknown][] }).__loadVisits__ ?? [])
      .filter(([position]) => loadStart !== undefined && position >= loadStart);
    (globalThis as { __loadVisits__?: unknown[] }).__loadVisits__ = [];
    if (occurrences && defaultMeasurement.current) {
      defaultMeasurement.current.loadTypeEntries += visits.length;
      for (const [position, key, isLive, ownership] of visits) {
        const held = [...Reflect.apply(Reflect.get(occurrences, 'readLive'), occurrences, [key]),
          ...Reflect.apply(Reflect.get(occurrences, 'readDormant'), occurrences, [key])];
        const first = Math.min(...held.map((occurrence) => occurrence.position));
        if (ownership !== undefined && (isLive || position === first)) defaultMeasurement.current.loadStrategyEntries++;
      }
    }
  }
`,
    ],
    after(
      'instancesByPath.set(field.pointer, kept.instance);',
      'instancePathEntries',
    ),
    [
      'instancesByPath.set(field.pointer, instance, field.isLive);',
      `if (field.isLive || !instancesByPath.has(field.pointer))
        ${count('instancePathEntries')};
      instancesByPath.set(field.pointer, instance, field.isLive);`,
    ],
    [
      'const recipes = collectAttachments(field, instance, expressions, priorRecipes);',
      `const recipes = collectAttachments(field, instance, expressions, priorRecipes);
        if (recipes !== priorRecipes) ${count('changedAttachmentRecipes')};`,
    ],
    [
      'const { load } = input;',
      `input = {
        ...input,
        previouslyLiveInstances: observePriorLiveIterations(input.previouslyLiveInstances, () => {
          ${count('previouslyLiveVisits')};
        }),
      };
      const { load } = input;`,
    ],
  ],
  'solve/utils/projection/candidate/rows/CheckpointSlots.ts': [
    after(
      'const prior = index.get(slot);',
      'changedSlotBindings',
    ),
  ],
};
