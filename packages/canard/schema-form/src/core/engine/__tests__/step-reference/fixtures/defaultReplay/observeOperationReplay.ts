/** Attach every observation to the operation's actual choice and checkpoint boundaries. */
export function observeOperationReplay(
  source: string,
  variant: 'current' | 'frozen',
): string {
  const point = (
    stage: string,
    view: string,
    proposal = 'undefined',
    details = '{}',
  ) =>
    `observeReplay("${stage}", ${view}, ${proposal}, marks, chargeLedger,
      refusedDefaults, refusedDeclarations, warnings, failures, ${details});`;

  const replacements = [
    [
      '      diagnostic = result.diagnostic;\n      break;',
      `      diagnostic = result.diagnostic;
        ${point('failed-solve', 'diagnostic', 'undefined', '{ budget }')}
        break;`,
    ],
    [
      '        if (!pending) break;\n        marks.add(pending.origin.rule.instance);',
      `        ${point('suppressed-choice', 'current', 'pending')}
        if (!pending) break;
        marks.add(pending.origin.rule.instance);`,
    ],
    [
      '    const pending = selectDefault(current, baseline, marks, workingLoad);\n    if (pending) {',
      `    const pending = selectDefault(current, baseline, marks, workingLoad);
        ${point('choice', 'current', 'pending')}
        if (pending) {`,
    ],
    [
      '        refusedDefaults.add(origin.rule.instance);\n        marks.add(origin.rule.instance);',
      `        refusedDefaults.add(origin.rule.instance);
        marks.add(origin.rule.instance);
        ${point('refused-fill', 'current', 'pending')}`,
    ],
    [
      '        continue;\n      }\n    }\n    const layer = collectInjects(seen, current, state.blueprint.root, step);',
      `        ${point('fill', 'current', 'pending', '{ load }')}
        continue;
      }
    }
    const layer = collectInjects(seen, current, state.blueprint.root, step);`,
    ],
    [
      "  return {\n    kind: 'settled',\n    checkpoint,\n    reports: [...warnings, ...reports],",
      `  ${point(
        'commit',
        'result.published',
        'undefined',
        `{ checkpoint, view: chosen?.view, first: first?.view,
              installedMarks: [...(chosen?.memory ?? callerMemory)]
                .filter(([, entry]) => entry.hasTakenDefault)
                .map(([instance]) => instance),
              load, reports }`,
      )}
      return {
        kind: 'settled',
        checkpoint,
        reports: [...warnings, ...reports],`,
    ],
  ];
  let observed = source;
  for (const [anchor, replacement] of replacements) {
    const index = observed.indexOf(anchor);
    if (index < 0 || observed.indexOf(anchor, index + anchor.length) !== -1)
      throw new Error(`Expected one ${variant} replay anchor: ${anchor}`);
    observed = observed.replace(anchor, () => replacement);
  }
  return observed;
}
