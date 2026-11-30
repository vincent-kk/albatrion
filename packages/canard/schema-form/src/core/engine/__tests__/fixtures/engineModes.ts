import { resetEngineDerivedRecords } from '../../utils/cache/derivedRecords';

/** Test switches that no product code reads; setting one only resets the derived record caches. */
interface Modes {
  /** Shipped pure-input reuse or the full-input reference path. */
  gatePredicate: 'on' | 'off';
  gateSelection: 'table' | 'off' | 'verify';
  gateWheel: 'skip' | 'record' | 'shadow';
  isDeriveShadowEnabled: boolean;
}
const modes: Modes = {
  gatePredicate: 'on',
  gateSelection: 'table',
  gateWheel: 'skip',
  isDeriveShadowEnabled: false,
};
/** All mode changes pass through setMode; counters remain with their producers. */
export const engineModes = {
  /** Read the private predicate control selected before tree construction. */
  get gatePredicate(): Modes['gatePredicate'] {
    return modes.gatePredicate;
  },
  get gateSelection(): Modes['gateSelection'] {
    return modes.gateSelection;
  },
  get gateWheel(): Modes['gateWheel'] {
    return modes.gateWheel;
  },
  get isDeriveShadowEnabled(): boolean {
    return modes.isDeriveShadowEnabled;
  },
  /** Set before building trees; changing this test/bench control invalidates existing tree contexts. */
  setMode<Name extends keyof Modes>(name: Name, value: Modes[Name]): void {
    if (modes[name] === value) return;
    modes[name] = value;
    resetEngineDerivedRecords();
  },
};
