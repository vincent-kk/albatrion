import type { ViewSnapshot } from './readViewSnapshot';

/** One deliberate defect per compared member; each returns false when the member has nothing to change. */
const PERTURBATIONS: Readonly<
  Record<
    keyof ViewSnapshot | 'order' | 'flagSuccesses',
    (snapshot: ViewSnapshot, product: ViewSnapshot) => boolean
  >
> = {
  fields: (snapshot) => {
    const entry = snapshot.fields.find(([, reading]) => reading.flags.visible);
    if (!entry) return false;
    entry[1] = { ...entry[1], flags: { ...entry[1].flags, visible: false } };
    return true;
  },
  order: (snapshot) => {
    if (snapshot.fields.length < 2) return false;
    const [first, second] = snapshot.fields;
    snapshot.fields[0] = second;
    snapshot.fields[1] = first;
    return true;
  },
  injects: (snapshot) => snapshot.injects.shift() !== undefined,
  resetInteraction: (snapshot) => snapshot.resetInteraction.shift() !== undefined,
  lineageAdvances: (snapshot) => snapshot.lineageAdvances.shift() !== undefined,
  nextInstance: (snapshot) => {
    snapshot.nextInstance += 1;
    return true;
  },
  derivedAdvance: (snapshot) => snapshot.derivedAdvance.shift() !== undefined,
  flagFacts: (snapshot) => {
    const [first] = snapshot.flagFacts.entries;
    if (!first) return false;
    snapshot.flagFacts.entries[0] = first.error === undefined
      ? { ...first, error: 'perturbed' }
      : { occurrence: first.occurrence };
    return true;
  },
  flagSuccesses: (snapshot, product) => {
    const reported = product.flagFacts.entries.filter(({ error }) => error === undefined);
    const index = snapshot.flagFacts.entries.findIndex(
      ({ occurrence, error }) =>
        error === undefined && reported.some((entry) => entry.occurrence === occurrence),
    );
    if (index < 0) return false;
    snapshot.flagFacts.entries.splice(index, 1);
    return true;
  },
  terminalSources: (snapshot) => snapshot.terminalSources?.shift() !== undefined,
  strategyOpenings: (snapshot) => snapshot.strategyOpenings?.shift() !== undefined,
  loadProtection: (snapshot) => {
    if (snapshot.loadProtection === undefined) return false;
    snapshot.loadProtection = undefined;
    return true;
  },
  loadTypes: (snapshot) => snapshot.loadTypes?.shift() !== undefined,
  loadStrategies: (snapshot) => snapshot.loadStrategies?.shift() !== undefined,
  defaultPlaces: (snapshot) => shiftList(snapshot, 'defaultPlaces'),
  latentDefaultPlaces: (snapshot) => shiftList(snapshot, 'latentDefaultPlaces'),
  defaultDependencies: (snapshot) => shiftList(snapshot, 'defaultDependencies'),
  instancesByPath: (snapshot) => dropAnswer(snapshot.instancesByPath),
  instancesBySlot: (snapshot) => dropAnswer(snapshot.instancesBySlot),
};

/** Every perturbation name, the directory's order included. */
export const PERTURBATION_NAMES = Object.keys(PERTURBATIONS) as (keyof typeof PERTURBATIONS)[];

/**
 * Apply one deliberate defect to a snapshot of the frozen walk.
 * @param snapshot - Snapshot to change in place
 * @param name - Member to break; `flagSuccesses` removes the first success the product reports
 * @param product - The product's snapshot of the same Solve, read and never changed
 * @returns Whether the snapshot had something to change
 */
export function perturbSnapshot(
  snapshot: ViewSnapshot,
  name: (typeof PERTURBATION_NAMES)[number],
  product: ViewSnapshot,
): boolean {
  return PERTURBATIONS[name](snapshot, product);
}

/** Drop the first entry of a list member that is an array; false when it is empty or not a list. */
function shiftList(
  snapshot: ViewSnapshot,
  name: 'defaultPlaces' | 'latentDefaultPlaces' | 'defaultDependencies',
): boolean {
  const value = snapshot[name];
  if (!Array.isArray(value) || value.length === 0) return false;
  snapshot[name] = value.slice(1);
  return true;
}

/** Make the first defined answer of a keyed reader undefined. */
function dropAnswer(answers: Record<string, number | undefined>): boolean {
  const key = Object.keys(answers).find((name) => answers[name] !== undefined);
  if (key === undefined) return false;
  answers[key] = undefined;
  return true;
}
