import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';

import { ajvConditionProvider } from './ajvConditionProvider';
import { catalogue } from './scene-comparison/catalogue';
import { classifyScene } from './scene-comparison/classifyScene';
import { expectedClasses } from './scene-comparison/expectedClasses';
import { normalizeRequirementSource } from './scene-comparison/normalizeRequirementSource';

it('keeps the reference-owned requirement snapshot equal to the authored fixtures', () => {
  const source = new URL(
    '../../settle/__tests__/fixtures/requirements/',
    import.meta.url,
  );
  const snapshot = new URL(
    './scene-comparison/requirement-snapshot/',
    import.meta.url,
  );
  const expected = readdirSync(source).filter(
    (file) => file.endsWith('.ts') && file !== 'requirementFamilies.ts',
  );
  expect(readdirSync(snapshot).sort()).toEqual(expected.sort());
  for (const file of expected)
    expect(readFileSync(new URL(file, snapshot), 'utf8'), file).toBe(
      normalizeRequirementSource(
        file,
        readFileSync(new URL(file, source), 'utf8'),
      ),
    );
});

it('classifies every requirement and boundary scene in each authored mode', () => {
  const switches = {
    undecidedDirectStartsLive: undefined,
    conditionProvider: ajvConditionProvider(),
  };
  const actual = catalogue.flatMap((entry) =>
    entry.scene.modes.map((mode) => {
      const { classification, stripped } = classifyScene(entry, mode, switches);
      const row = [entry.file, entry.line, mode, classification];
      if (stripped) row.push(stripped.classification);
      return row.join(' | ');
    }),
  );
  expect(actual).toEqual(expectedClasses);
});

it('publishes the recovered formula without its superseded failure', () => {
  const entry = catalogue.find(({ line }) =>
    line.endsWith('/derived-reevaluates-successfully-after-a-default'),
  );
  if (!entry) throw new Error('Expected a default recovery fixture');
  expect(classifyScene(entry, 'sequential').comparison.readings).toEqual({
    'value /a': 'B',
    'value /b': 'B',
    thrown: [],
    reports: [],
    status: 'stable',
  });
});
