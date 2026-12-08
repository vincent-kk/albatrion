import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { rolldown } from 'rolldown';

import type { measureReachedView } from './measureReachedView';

/** Count only model comparisons invoked for formula keys. */
const comparisonProbe = `function measureFormulaComparison(compare) {
  reachedViewTrialState.formulaComparisonDepth++;
  try { return compare(); }
  finally { reachedViewTrialState.formulaComparisonDepth--; }
};`;

/** Count slots inspected by the model comparison, including holes checked for presence. */
const countComparedPosition = `if (reachedViewTrialState.current && reachedViewTrialState.formulaComparisonDepth)
  reachedViewTrialState.current.formulaComparisonPositions++;`;

/**
 * Bundle measurement using test-only observation around the actual producers.
 * @param baseline - Optional selected 2a source archive for paired measurement
 * @returns A runner sharing its armed counters with the bundled engine
 */
export async function buildReachedViewTrial(baseline?: string): Promise<typeof measureReachedView> {
  const settle = fileURLToPath(new URL('../../../../settle', import.meta.url));
  const packageRoot = fileURLToPath(new URL('../../../../../../../', import.meta.url));
  const runner = fileURLToPath(new URL('./measureReachedView.ts', import.meta.url));
  const state = fileURLToPath(new URL('./reachedViewTrialState.ts', import.meta.url));
  const classify = fileURLToPath(new URL('./classifyRowRewrite.ts', import.meta.url));
  const priorObserver = fileURLToPath(new URL('../observePriorLiveIterations.ts', import.meta.url));
  const pageVersion = join(settle, 'solve/utils/checkpoint/PageVersion.ts');
  const virtual = '\0reached-view-trial';
  const bundle = await rolldown({
    input: virtual,
    platform: 'node',
    tsconfig: join(packageRoot, 'tsconfig.json'),
    external: (id) => id !== virtual && !id.startsWith('@/') &&
      !id.startsWith('.') && !isAbsolute(id),
    plugins: [{
      name: 'reached-view-trial',
      resolveId: (id) => id === virtual ? virtual : undefined,
      load(id) {
        if (id === virtual)
          return `import { measureReachedView } from ${JSON.stringify(runner)};
            import { reachedViewTrialState } from ${JSON.stringify(state)};
            import { PageVersion } from ${JSON.stringify(pageVersion)};
            register((width, scenario) => measureReachedView(width, scenario, (size) => {
              const previous = reachedViewTrialState.current;
              reachedViewTrialState.current = undefined;
              const directory = new PageVersion().edit();
              directory.write(size - 1, 1);
              reachedViewTrialState.current = previous;
              directory.seal().edit().write(size - 1, 2);
            }));`;
        const path = relative(settle, id);
        return baseline && !path.startsWith('..') && !isAbsolute(path)
          ? readFileSync(join(baseline, path), 'utf8') : undefined;
      },
      transform(code, id) {
        const file = relative(settle, id);
        let observed = code;
        const replace = (anchor: string, next: string) => {
          if (observed.split(anchor).length !== 2)
            throw new Error(`Expected one reached-view probe in ${file}: ${anchor}`);
          observed = observed.replace(anchor, () => next);
        };
        if (file === 'solve/utils/view/takeProjectedReading.ts') {
          replace('return pending.pop();', `
            if (reachedViewTrialState.current && pending.length)
              reachedViewTrialState.current.pops++;
            return pending.pop();`);
        } else if (file === 'solve/utils/projection/recipes/repairBranchContributions.ts') {
          const anchor = 'const contribution = project(before);';
          replace(anchor, `${anchor}
            if (reachedViewTrialState.current && branch.facts.pointer === '/rows')
              reachedViewTrialState.current.publicationRepairIterations++;`);
        } else if (file === 'solve/utils/view/collectSolvedView.ts') {
          // The opening-extent scenarios' box is /holder/box; its filled child is visited for its own source edit.
          replace('    const occurrence = String(ordinal++);', `
            const occurrence = String(ordinal++);
            if (reachedViewTrialState.current && field.pointer.startsWith('/holder/box/') && field.pointer !== '/holder/box/filled')
              reachedViewTrialState.current.occurrencesVisitedForOpeningScope++;`);
          replace('    if (openingLoad) activeOpeningLoads.set(readOpeningIdentity(openingLoad), openingLoad);', `
            if (openingLoad) activeOpeningLoads.set(readOpeningIdentity(openingLoad), openingLoad);
            if (reachedViewTrialState.current) reachedViewTrialState.visitedPositions.push(ordinal - 1);`);
          // The load start is known once the traversal ends (rule P4); count this Solve's visits at or after it.
          replace('  const coordinates = checkpoint.finishCoordinates(', `
            if (reachedViewTrialState.current && loadStart !== undefined)
              reachedViewTrialState.current.fieldsVisitedAfterLoadStart +=
                reachedViewTrialState.visitedPositions.filter((position) => position >= loadStart).length;
            reachedViewTrialState.visitedPositions = [];
            const coordinates = checkpoint.finishCoordinates(`);
          replace('field: children[index],', `
            field: ((child) => {
              const counts = reachedViewTrialState.current;
              if (counts) {
                counts.traversalOpens++;
                if (!reachedViewTrialState.reached.some((path) =>
                  child.source.path.slice(0, path.length).every((part, offset) =>
                    part === path[offset]))) counts.unchangedSiblings++;
              }
              return child;
            })(children[index]),`);
          replace('const child = direct.childAt(position);', `
            const child = direct.childAt(position);
            if (child && reachedViewTrialState.current) {
              reachedViewTrialState.current.traversalOpens++;
              if (!reachedViewTrialState.reached.some((path) =>
                child.source.path.slice(0, path.length).every((part, offset) =>
                  part === path[offset])))
                reachedViewTrialState.current.unchangedSiblings++;
            }`);
          const oldFlagReplay = 'for (const [position, occurrence] of previousRuns?.flags.readRange(preorder, preorderEnd) ?? []) {';
          if (observed.includes('previousRuns?.flags.readRange(')) replace(oldFlagReplay, `${oldFlagReplay}
            if (reachedViewTrialState.current) reachedViewTrialState.current.borrowedFlagReplays += occurrence.attempts.length;`);
          else replace('const position = Number(key);', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.borrowedFlagReplays += occurrence.attempts.length;
            if (reachedViewTrialState.current) reachedViewTrialState.current.flagOccurrencesReinvoked++;
            const position = Number(key);`);
          const indexedFlags = observed.includes('new FlagReaderIndex(');
          const seal = observed.includes('runs.finish(fields);') ? 'runs.finish(fields);'
            : observed.includes('viewContributions.set(fields, { terminal: terminalSources, paths:')
            ? 'viewContributions.set(fields, { terminal: terminalSources, paths: instancesByPath });'
            : indexedFlags ? 'viewContributions.set(view, { terminal: terminalSources });'
            : 'viewContributions.set(view, { attachments, terminal: terminalSources });';
          replace(seal, `${seal}
            const flagCounts = reachedViewTrialState.current;
            if (flagCounts) {
              flagCounts.selectedLiveFields = fields.size;
              for (const instance of fields.keys())
                if (fields.readOccurrence?.(instance)?.lineage) flagCounts.lineageEntries++;
              flagCounts.storedFlagOccurrences = flagFacts.size;
              for (const [, { attempts }] of flagFacts.readRange(0, ordinal)) {
                flagCounts.storedFlagAttempts += attempts.length;
                for (const { proof } of attempts) flagCounts.storedFlagReadProofs += proof?.reads.length ?? 0;
              }
              ${indexedFlags ? `
                const paths = Reflect.get(flagReaders, '__paths__');
                const owners = Reflect.get(flagReaders, '__owners__');
                flagCounts.storedFlagAddressBuckets = paths.size;
                flagCounts.storedFlagOwnerBuckets = owners.size;
                for (const [, cells] of paths.entries()) flagCounts.storedFlagEdges += cells.size;
                for (const [, cells] of owners.entries()) flagCounts.storedFlagOwnerPaths += cells.length;
              ` : ''}
            }
          `);
          replace('flagEvaluations: flagEvaluator.evaluations,', `
            flagEvaluations: ((evaluations) => {
              if (reachedViewTrialState.current) reachedViewTrialState.current.flagReportEntries += evaluations.length;
              return evaluations;
            })(flagEvaluator.evaluations),`);
          const rebinding = 'if (!field.isLive) provisionalSlots.set(source.slot, instance);';
          replace(rebinding, `${rebinding}

            if (!field.isLive && reachedViewTrialState.current &&
              previousView?.instancesBySlot?.get(source.slot) !== instance)
              reachedViewTrialState.current.dormantRebindings++;`);
          replace('borrowedCount += liveEnd - live;', `
            if (reachedViewTrialState.current && field.pointer === '/rows')
              reachedViewTrialState.current.borrowedRecords += until - first;
            borrowedCount += liveEnd - live;`);
          replace('(advanceDepths[source.path.length] ??= []).push(advance);', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.keyAdvances++;
            (advanceDepths[source.path.length] ??= []).push(advance);`);
          replace('derivedAdvance.push({ instance, key: undefined });', `{
            if (reachedViewTrialState.current) reachedViewTrialState.current.keyAdvances++;
            derivedAdvance.push({ instance, key: undefined });
          }`);
          replace('const { load } = input;', `
            input = {
              ...input,
              previouslyLiveInstances: observePriorLiveIterations(input.previouslyLiveInstances, () => {
                if (reachedViewTrialState.current) reachedViewTrialState.current.priorLiveScan++;
              }),
            };
            const { load } = input;`);
          observed = `import { observePriorLiveIterations } from ${JSON.stringify(priorObserver)};\n${observed}`;
        } else if (file === 'solve/utils/view/utils/readOpeningScopeChanges.ts') {
          const prior = 'const changed = new Set(prior?.keys());';
          replace(prior, `if (reachedViewTrialState.current) reachedViewTrialState.current.openingSlotChecks += prior?.size ?? 0;
            ${prior}`);
          const scope = 'for (const [slot, { load }] of openings ?? []) {';
          replace(scope, `${scope}
            if (reachedViewTrialState.current) reachedViewTrialState.current.openingSlotChecks++;`);
        } else if (file === 'solve/utils/projection/candidate/rows/CheckpointRows.ts') {
          if (baseline && observed.includes('private __changesOrder__')) {
            replace('this.__changesOrder__ = true;', `
              if (reachedViewTrialState.current && PublicationDirectory.position(cell) !== undefined)
                reachedViewTrialState.current.shiftedRows++;
              this.__changesOrder__ = true;`);
            const scan = 'for (let ordinal = 0; ordinal < previous.liveCount; ordinal++) {';
            replace(scan, `${scan}
              if (reachedViewTrialState.current) reachedViewTrialState.current.orderScan++;`);
            replace('this.__liveCount__ = end;', `
              if (reachedViewTrialState.current) {
                reachedViewTrialState.current.borrowedRuns++;
                reachedViewTrialState.current.borrowedRows += end - start;
              }
              this.__liveCount__ = end;`);
          } else {
            const rewrite = '    const working = this.__rows__.read(address);\n    if (this.__previous__) this.__invalidatePublication__(address);';
            replace(rewrite, `
              if (reachedViewTrialState.current && previousRow) {
                const cause = classifyRowRewrite(previousRow, {
                  source, template: field.template, entry: field.entry, ordinal, publicChildren: publicRange,
                  equationChildren: equationRange, flags: previousRow.flags & ~OccurrenceFlag.LocalReading, alternate,
                }, (previousRow.flags & ~OccurrenceFlag.LocalReading) === flags &&
                  (previousRow.bindings ? matchesStoredPublicationBindings(previousRow.bindings, declarations) : sameBinding) &&
                  sameCheckpointLineage(previousRow.lineage, routes?.lineage),
                  (before, after) => sameCandidateDeclaration(before, expandDeclarationBinding(after)));
                if (cause === 'range') reachedViewTrialState.current.rowsRewrittenForRangeIdentity++;
                else if (cause === 'source') reachedViewTrialState.current.rowsRewrittenForEqualSource++;
              }
${rewrite}`);
            const retire = 'for (const instance of departed) {';
            replace(retire, `${retire}
              if (reachedViewTrialState.current) reachedViewTrialState.current.departedRows++;`);
            const splice = 'return this.__publication__.borrow(start, end);';
            replace(splice, `
              const accepted = this.__publication__.borrow(start, end);
              if (accepted && reachedViewTrialState.current) {
                reachedViewTrialState.current.borrowedRuns++;
                reachedViewTrialState.current.borrowedRows += end - start;
                if (end === start) reachedViewTrialState.current.zeroWidthIntervals++;
              }
              return accepted;`);
          }
        } else if (file === 'operation/operation.ts') {
          const previous = 'for (const instance of current.fields.keys()) completed.add(instance);';
          if (baseline && !observed.includes('newlyLiveByFields')) replace(previous, `
            for (const instance of current.fields.keys()) {
              if (reachedViewTrialState.current) reachedViewTrialState.current.completedKeyScan++;
              completed.add(instance);
            }
          `);
          else replace('for (const instance of newlyLive ?? current.fields.keys())', `
            for (const instance of newlyLive ?? current.fields.keys())
              if (reachedViewTrialState.current && ++reachedViewTrialState.current[newlyLive ? 'completedDelta' : 'completedKeyScan'] && false) {}
              else`);
        } else if (file === 'solve/utils/checkpoint/PageEditor.ts') {
          const priorWriter = baseline && observed.includes('private __stride__:');
          if (priorWriter) {
            replace('    const { block, leaf } = this.__cursor__;', `
              const counts = reachedViewTrialState.current;
              const before = counts?.numericPageCopies ?? 0;
              const { block, leaf } = this.__cursor__;
            `);
            replace('this.__root__ = this.__write__(this.__root__, this.__stride__, address, value);', `
              this.__root__ = this.__write__(this.__root__, this.__stride__, address, value);
              if (counts) counts.maximumCopiesPerWrite = Math.max(counts.maximumCopiesPerWrite, counts.numericPageCopies - before);
            `);
            replace('      const values = page?.owner === this.__owner__ && previous', `
              if (previous && page?.owner !== this.__owner__ && reachedViewTrialState.current)
                reachedViewTrialState.current.numericPageCopies++;
              const values = page?.owner === this.__owner__ && previous
            `);
            replace('    const children = page?.owner === this.__owner__ && previous', `
              if (previous && page?.owner !== this.__owner__ && reachedViewTrialState.current)
                reachedViewTrialState.current.numericPageCopies++;
              const children = page?.owner === this.__owner__ && previous
            `);
          } else {
            replace('    const { block, leaf } = this.__cursor__;', `
              const counts = reachedViewTrialState.current;
              const before = counts?.numericPageCopies ?? 0;
              const { block, leaf } = this.__cursor__;
            `);
            const write = 'this.__root__ = writePage(this.__root__, this.__owner__, address, value, this.__cursor__, this.__counted__);';
            replace(write, `${write}
              if (counts) counts.maximumCopiesPerWrite = Math.max(counts.maximumCopiesPerWrite, counts.numericPageCopies - before);
            `);
          }
        } else if (file === 'solve/utils/checkpoint/utils/pageTree/utils/clonePageCells.ts') {
          replace('return previous.slice();', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.numericPageCopies++;
            return previous.slice();`);
        } else if (file === 'solve/utils/projection/candidate/rows/PublicationDraft.ts') {
          const claim = 'for (const [, { start, end }] of this.__claims__.entries()) {';
          replace(claim, `${claim}
            if (reachedViewTrialState.current) reachedViewTrialState.current.publicationFinishVisits++;`);
          for (const range of ['range(cursor, start)', 'range(cursor)']) {
            const loop = `for (const instance of this.__previous__.${range}) departed.push(instance);`;
            replace(loop, `for (const instance of this.__previous__.${range}) {
              if (reachedViewTrialState.current) reachedViewTrialState.current.publicationFinishVisits++;
              departed.push(instance);
            }`);
          }
        } else if ((baseline && file.endsWith('/rows/CheckpointRadix.ts')) ||
          file.includes('/rows/utils/radix/')) {
          const isLegacyRadix = !!baseline && file.endsWith('/rows/CheckpointRadix.ts');
          const routes = isLegacyRadix || file.endsWith('/rightBit.ts');
          const keys = isLegacyRadix || file.endsWith('/firstDifference.ts');
          if (isLegacyRadix || file.endsWith('/findLeaf.ts')) {
            const findLeaf = "  while ('bit' in node) node = rightBit(key, node.bit) ? node.right : node.left;";
            replace(findLeaf, `
              const counts = reachedViewTrialState.current;
              if (counts) counts.radixLeafSearches++;
              if (counts && reachedViewTrialState.linkDepth) counts.linkPageHops++;
              while ('bit' in node) {
                if (counts) counts.radixLookupSteps++;
                if (counts && reachedViewTrialState.linkDepth) counts.linkPageHops++;
                node = rightBit(key, node.bit) ? node.right : node.left;
              }`);
          }
          if (routes) {
            const readDigit = 'const digit = unit < key.length ? key.charCodeAt(unit) + 1 : 0;';
            replace(readDigit, `if (reachedViewTrialState.current) {
              reachedViewTrialState.current.radixRouteSteps++;
              if (unit >= key.length) reachedViewTrialState.current.radixSentinels++;
            }
            ${readDigit}`);
          }
          for (const [match, expected, source] of [
            ['key.charCodeAt(unit)', 1, 'radixRouteDigits'],
            ['left.charCodeAt(unit)', 2, 'radixKeyDigits'],
            ['right.charCodeAt(unit)', 2, 'radixKeyDigits'],
          ] as const) {
            if (!isLegacyRadix && (source === 'radixRouteDigits' ? !routes : !keys)) continue;
            const parts = observed.split(match);
            if (parts.length !== expected + 1)
              throw new Error(`Expected ${expected} reached-view anchors in ${file}: ${match}`);
            observed = parts.join(
              `((reachedViewTrialState.current && (++reachedViewTrialState.current.radixDigitReads, ++reachedViewTrialState.current.${source})), ${match})`);
          }
        } else if (file === 'solve/utils/projection/candidate/rows/utils/publication/PublicationLinks.ts') {
          const lookup = 'this.__pages__.read(Math.floor(key / KEYS_PER_PAGE))';
          // Contributor sequences keep links here too; reads inside PreorderContributors are theirs.
          replace(`const page = ${lookup};`, `const page = (() => {
            const counts = reachedViewTrialState.current;
            if (!counts) return ${lookup};
            const levels = (() => {
              const root = Reflect.get(this.__pages__, '__root__');
              return root ? 1 + Math.round(Math.log(root.stride) / Math.log(32)) : 0;
            })();
            const isContributor = reachedViewTrialState.contributorDepth > 0;
            const hops = isContributor ? counts.contributorLinkPageHops : counts.linkPageHops;
            if (isContributor) {
              counts.contributorLinkSteps++;
              counts.maxContributorLinkLevels = Math.max(counts.maxContributorLinkLevels, levels);
            } else {
              counts.linkSteps++;
              counts.maxLinkKey = Math.max(counts.maxLinkKey, key);
              counts.maxLinkLevels = Math.max(counts.maxLinkLevels, levels);
            }
            reachedViewTrialState.linkDepth++;
            try { return ${lookup}; }
            finally {
              reachedViewTrialState.linkDepth--;
              if (isContributor)
                counts.maxContributorLinkPageHops = Math.max(counts.maxContributorLinkPageHops, counts.contributorLinkPageHops - hops);
              else counts.maxLinkPageHops = Math.max(counts.maxLinkPageHops, counts.linkPageHops - hops);
            }
          })();`);
          replace('      page = { mask: previous?.mask ?? 0, parents: previous?.parents.slice() ?? [] };', `
            if (previous && reachedViewTrialState.current) reachedViewTrialState.current.packedLinkPageCopies++;
            page = { mask: previous?.mask ?? 0, parents: previous?.parents.slice() ?? [] };
          `);
        } else if (file === 'solve/utils/projection/candidate/rows/PreorderContributors.ts') {
          // Ids are reissued from the least free slot, so the counter is the largest live id plus one.
          const issue = 'const claim: Contribution<Value> = { id: handles.readFirstFree(), key, value, preferred };';
          replace(issue, `${issue}
            if (reachedViewTrialState.current) reachedViewTrialState.current.contributorIdsIssued =
              Math.max(reachedViewTrialState.current.contributorIdsIssued, claim.id + 1);`);
          replace('export class PreorderContributors<Value> extends Map<string, Value> {',
            'export class PreorderContributors<Value> extends Map<string, Value> {');
          observed += `
            for (const name of Object.getOwnPropertyNames(PreorderContributors.prototype)) {
              const descriptor = Object.getOwnPropertyDescriptor(PreorderContributors.prototype, name);
              if (name === 'constructor' || typeof descriptor?.value !== 'function') continue;
              const original = descriptor.value;
              Object.defineProperty(PreorderContributors.prototype, name, { ...descriptor, value(...args) {
                reachedViewTrialState.contributorDepth++;
                try { return original.apply(this, args); }
                finally { reachedViewTrialState.contributorDepth--; }
              } });
            }`;
        } else if (file === 'solve/utils/projection/candidate/rows/utils/publication/createPublicationBranch.ts') {
          // A branch is keyed by a handle of the pair it separates, so a contributor branch keys no id beyond those issued.
          replace('    key: boundary,', `    key: ((reachedViewTrialState.current && reachedViewTrialState.contributorDepth > 0 &&
              (reachedViewTrialState.current.contributorIdsIssued =
                Math.max(reachedViewTrialState.current.contributorIdsIssued, boundary + 1))), boundary),`);
        } else if (file === 'solve/utils/checkpoint/pageTree.ts') {
          const descent = '    const digit = Math.floor((address - page.start) / page.stride);';
          replace(descent, `    if (reachedViewTrialState.current && reachedViewTrialState.linkDepth)
              reachedViewTrialState.current[reachedViewTrialState.contributorDepth ? 'contributorLinkPageHops' : 'linkPageHops']++;
            ${descent.trim()}`);
        } else if (file === 'solve/utils/view/utils/readBorrowedPublishedField.ts') {
          replace('const pointer = prior.context.dataPath;', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.borrowedReadingChecks++;
            const pointer = prior.context.dataPath;`);
          replace('const activeGatedBranches = readActiveGatedBranches(field.selected);', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.reboundReadings++;
            const activeGatedBranches = readActiveGatedBranches(field.selected);`);
        } else if (file === 'solve/utils/view/CheckpointReadings.ts') {
          const call = baseline && observed.includes('pending.read(')
            ? 'pending.read(reading, ordinal, this, local)'
            : baseline && !observed.includes('  readOccurrence(')
              ? 'readBorrowedPublishedField(reading, pending, this, local)'
              : 'readBorrowedPublishedField(reading, pending, this, local, row)';
          replace(call, `(() => {
            if (reachedViewTrialState.current) reachedViewTrialState.current.borrowedObservations++;
            reachedViewTrialState.observationDepth++;
            try { return ${call}; }
            finally { reachedViewTrialState.observationDepth--; }
          })()`);
        } else if (file === 'solve/utils/derived/evaluateDerived.ts') {
          replace('  const field = findProjectedField(root, rule.pointer);', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.formulaVisits++;
            const field = findProjectedField(root, rule.pointer);`);
          replace('    const inputs = rule.arguments.map(read);', `
            if (reachedViewTrialState.current) reachedViewTrialState.current.formulaEvaluations++;
            const inputs = rule.arguments.map(read);`);
          const comparison = observed.includes('sameDerivedReadKey(prior, key)')
            ? 'sameDerivedReadKey(prior, key)' : 'sameModelValue(prior, key)';
          replace(comparison, `measureFormulaComparison(() => ${comparison})`);
          observed = comparisonProbe + '\n' + observed;
        } else if (file === 'solve/utils/graph/settleLayout/registers/readHeldCertificate.ts') {
          const comparator = observed.includes('sameDerivedReadKey(input.memory.get(instance)?.derivedKey, held.key)')
            ? 'sameDerivedReadKey(input.memory.get(instance)?.derivedKey, held.key)'
            : 'sameModelValue(input.memory.get(instance)?.derivedKey, held.key)';
          replace(comparator, `measureFormulaComparison(() => ${comparator})`);
          observed = comparisonProbe + '\n' + observed;
        } else if (file === 'solve/utils/view/readDerivedAdvance.ts') {
          const comparator = observed.includes('sameDerivedReadKey(previous, result.key)')
            ? 'sameDerivedReadKey(previous, result.key)' : 'sameModelValue(previous, result.key)';
          replace(comparator, `measureFormulaComparison(() => ${comparator})`);
          observed = comparisonProbe + '\n' + observed;
        } else if (file === 'solve/utils/graph/applyEquation/sameComputation.ts') {
          for (const comparator of ['sameModelValue(previous.key, result.key)', 'sameModelValue(previous.value, result.value)'])
            replace(comparator, `measureFormulaComparison(() => ${comparator})`);
          observed = comparisonProbe + '\n' + observed;
        } else if (file === 'utils/readings/sameModelValue.ts') {
          const object = 'for (const key of keys) {';
          replace(object, object + '\n' + countComparedPosition);
          const array = 'for (let index = 0; index < before.length; index++) {';
          replace(array, array + '\n' + countComparedPosition);
        } else if (file === 'solve/utils/projection/compoundValue/utils/buildCompoundValuePages.ts' ||
          file === 'solve/utils/projection/compoundValue/utils/hasSameCompoundKeys.ts') {
          const loop = file.endsWith('/buildCompoundValuePages.ts')
            ? 'for (let ordinal = 0; ordinal < width; ordinal++) {'
            : 'for (let ordinal = 0; ordinal < before.width; ordinal++) {';
          replace(loop, `${loop}
            if (reachedViewTrialState.current) reachedViewTrialState.current.formulaComparisonPositions++;`);
        } else if (file === 'solve/utils/graph/settleLayout/relations/appendReaderIndex.ts') {
          const suffix = 'records.sort((left, right) => left.position - right.position);';
          replace(suffix, `if (reachedViewTrialState.current) reachedViewTrialState.current.graphSortedElements += records.length;
            ${suffix}`);
          const ranges = 'index[key] = [...index[channel].keys()].sort();';
          replace(ranges, `if (reachedViewTrialState.current) reachedViewTrialState.current.graphSortedElements += index[channel].size;
            ${ranges}`);
        } else if (file === 'solve/utils/graph/settleLayout/relations/patchWriterRows.ts') {
          const row = 'for (const [writer, equation] of equations.entries()) {';
          replace(row, `${row}
            if (reachedViewTrialState.current) reachedViewTrialState.current.graphWriterRows++;`);
        } else if (file === 'solve/utils/graph/settleLayout/registers/readChangedRegisterReaders.ts') {
          const entry = 'const live = new Map(current.components.map((component) =>';
          replace(entry, `if (reachedViewTrialState.current) reachedViewTrialState.current.graphRegisterRows += current.components.length;
            ${entry}`);
          const comparison = 'previous.readerRows[ordinal] === current.readerRows[next[member]]';
          replace(comparison, `((reachedViewTrialState.current && reachedViewTrialState.current.graphRegisterRows++), ${comparison})`);
        } else if (file === 'solve/utils/graph/settleLayout.ts') {
          replace("queue.enqueue(ordinal, predecessor ? 'source or key journal' : 'no completed predecessor');", `{
            if (reachedViewTrialState.current) reachedViewTrialState.current.fullEnqueue++;
            queue.enqueue(ordinal, predecessor ? 'source or key journal' : 'no completed predecessor');
          }`);
        } else if (file === 'solve/utils/projection/candidate/rows/CandidateProjection.ts') {
          replace('this.mark(source.path, true);', `{
            if (reachedViewTrialState.current) reachedViewTrialState.current.openingSlotChecks++;
            this.mark(source.path, true);
          }`);
          replace('for (const slot of input.terminalSources?.keys() ?? []) {', `
            for (const slot of input.terminalSources?.keys() ?? []) {
              if (reachedViewTrialState.current) reachedViewTrialState.current.terminalSlotChecks++;`);
        } else if (file === 'solve/utils/projection/candidate/children/replayCandidateChildren.ts') {
          replace('for (const token of Object.keys(previous ?? {}))', `
            if (reachedViewTrialState.current)
              reachedViewTrialState.current.replacedContainerKeyChecks +=
                Object.keys(previous ?? {}).length + Object.keys(object ?? {}).length;
            for (const token of Object.keys(previous ?? {}))`);
          replace('if (arraySupplyChanged && Array.isArray(before.array))', `
            if (arraySupplyChanged && reachedViewTrialState.current)
              reachedViewTrialState.current.replacedContainerKeyChecks +=
                (before.array?.length ?? 0) + (array?.length ?? 0);
            if (arraySupplyChanged && Array.isArray(before.array))`);
        } else if (file === 'operation/utils/budget/recordEvaluations.ts') {
          replace('if (error === undefined) {', `
            if (error === undefined) {
              if (reachedViewTrialState.current) reachedViewTrialState.current.successChecks++;`);
        } else if (file === 'solve/utils/projection/assembleFieldProjection.ts') {
          replace('Array.from(contributions.fields(), readChild)', `
            Array.from(contributions.fields(), (child) => {
              if (reachedViewTrialState.current && reachedViewTrialState.nativeDepth)
                reachedViewTrialState.current.nativeOutputOpens++;
              return readChild(child);
            })`);
          replace('const buildBranchValue = () =>\n', `
            const buildBranchValue = () => {
              reachedViewTrialState.nativeDepth++;
              try { return (\n`);
          replace(': shape.value;', `
              : shape.value);
              } finally { reachedViewTrialState.nativeDepth--; }
            };`);
          replace('const field = contributions.at(ordinal)?.field;', `
            const field = contributions.at(ordinal)?.field;
            if (field && reachedViewTrialState.current) {
              if (reachedViewTrialState.nativeDepth) reachedViewTrialState.current.nativeOutputOpens++;
              else if (reachedViewTrialState.observationDepth) reachedViewTrialState.current.observationChildOpens++;
            }`);
        } else if (file === 'solve/utils/projection/publication/capturePublicationField.ts') {
          const capture = baseline && observed.includes('kept: borrowedCheckpointReadings.get(field)')
            ? 'return {\n    types: facts.types,'
            : observed.includes('children: nested, native };')
              ? 'return { local: { value, localOutput }, children: nested, native };'
              : 'return { local: { value, localOutput }, children: nested };';
          replace(capture, `if (reachedViewTrialState.current) reachedViewTrialState.current.localPublicationCaptures++;
            ${capture}`);
        } else if (file === 'solve/utils/projection/recipes/PageContributions.ts') {
          replace('const contribution = edited ?? this.__read__(ordinal);', `
            const contribution = edited ?? this.__read__(ordinal);
            if (contribution && !edited && reachedViewTrialState.current && reachedViewTrialState.nativeDepth)
              reachedViewTrialState.current.nativePagedOpens++;`);
        } else return undefined;
        const classifier = observed.includes('classifyRowRewrite(')
          ? `import { classifyRowRewrite } from ${JSON.stringify(classify)};\nimport { expandDeclarationBinding } from '../../../selection/declarationBinding';\n` : '';
        return `${classifier}import { reachedViewTrialState } from ${JSON.stringify(state)};\n${observed}`;
      },
    }],
  });
  try {
    const output = await bundle.generate({ format: 'cjs', codeSplitting: false });
    const chunk = output.output[0];
    if (chunk?.type !== 'chunk') throw new Error('Missing reached-view bundle');
    let measure: typeof measureReachedView | undefined;
    new Function('require', 'register', chunk.code)(
      createRequire(import.meta.url),
      (run: typeof measureReachedView) => { measure = run; },
    );
    if (!measure) throw new Error('Missing reached-view trial runner');
    return measure;
  } finally {
    await bundle.close();
  }
}
