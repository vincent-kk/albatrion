/**
 * Compare live borrow coordinates with independently visited frozen occurrences.
 * @param source - Unchanged producer module
 * @param frozen - Whether the full traversal is being observed
 * @returns Producer accompanied by trace calls, with no changed results.
 */
export function instrumentCoverageReplay(
  source: string,
  frozen: boolean,
): string {
  let observed = source;
  const replace = (anchor: string, next: string) => {
    if (observed.split(anchor).length !== 2)
      throw new Error('Missing exact coverage producer anchor: ' + anchor);
    observed = observed.replace(anchor, next);
  };
  replace(
    'const { load } = input;',
    `const { load } = input;
    replayProbe.start(input.canonicalBindings?.previous?.fields, input, ${frozen ? 'solution.equations' : '[]'});
  `,
  );
  if (frozen) {
    replace(
      'const { source } = field;',
      `const { source } = field;
      const observedOrdinal = replayProbe.occurrence(field, coverageParents.get(current));
      if (field.opening || field.transition) replayProbe.effect(source.path);
    `,
    );
    replace(
      'const charged = new Set<string>();',
      `const charged = new Set<string>();
      const coverageParents = new WeakMap();
    `,
    );
    replace(
      '      pending.push({\n        field: children[index],',
      `      {
        const childFrame = {
        field: children[index],`,
    );
    replace(
      '        isOverwritten,\n      });\n  }',
      `        isOverwritten,
        };
        coverageParents.set(childFrame, observedOrdinal);
        pending.push(childFrame);
      }
    }
  `,
    );
    replace(
      'if (advance) {',
      'if (advance) { replayProbe.effect(source.path);',
    );
    replace(
      'if (demand && !charged.has(source.slot)) {',
      'if (demand && !charged.has(source.slot)) { replayProbe.effect(source.path);',
    );
    const allocation = 'const instance = existing ?? nextInstance++;';
    replace(
      allocation,
      allocation +
        '\nreplayProbe.allocate(observedOrdinal, instance, existing === undefined);\nreplayProbe.register(observedOrdinal, solution.computed.get(source.slot));',
    );
    replace(
      'checkpoint.publish(field, source, kept, true);',
      `
      replayProbe.publish(observedOrdinal, kept.instance);
      checkpoint.publish(field, source, kept, true);
    `,
    );
    const retained =
      'checkpoint.publish(field, checkpoint.readInstalledSource(source.slot), priorReading, true);';
    replace(
      retained,
      'replayProbe.publish(observedOrdinal, priorReading.instance);\n      ' +
        retained,
    );
    replace(
      '      checkpoint.publish(\n        field,',
      `
      replayProbe.publish(observedOrdinal, instance);
      checkpoint.publish(
        field,`,
    );
    replace(
      'const derivedAdvance = advanceDepths.flat();',
      `
      replayProbe.finish(fields, collectsAdvances, !!load, true);
      const derivedAdvance = advanceDepths.flat();
    `,
    );
  } else {
    replace(
      'borrowedCount += liveEnd - live;',
      `
      replayProbe.borrow(preorder, preorderEnd, live, liveEnd, startPreorder, ordinal, startLive);
      borrowedCount += liveEnd - live;
    `,
    );
    replace(
      'contexts.bindFields(fields);',
      `
      replayProbe.finish(fields, collectsAdvances, !!load, false);
      contexts.bindFields(fields);
    `,
    );
  }
  return observed;
}
