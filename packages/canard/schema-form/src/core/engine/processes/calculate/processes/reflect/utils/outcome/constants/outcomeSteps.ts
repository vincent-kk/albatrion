import type { OutcomeStep } from '../../../types/outcomeStep';
import { carryContinuations } from '../steps/carryContinuations';
import { closeUnchangedOutcome } from '../steps/closeUnchangedOutcome';
import { deliverOutcomeReports } from '../steps/deliverOutcomeReports';
import { installOutcomeReadings } from '../steps/installOutcomeReadings';
import { linkOutcomeChildren } from '../steps/linkOutcomeChildren';
import { moveHeldIssues } from '../steps/moveHeldIssues';
import { publishOutcomeInactiveEntries } from '../steps/publishOutcomeInactiveEntries';
import { publishOutcomeMisfits } from '../steps/publishOutcomeMisfits';
import { publishOutcomeRuntime } from '../steps/publishOutcomeRuntime';
import { publishOutcomeSources } from '../steps/publishOutcomeSources';
import { refreshOutcomeIssues } from '../steps/refreshOutcomeIssues';
import { relocateLifetimes } from '../steps/relocateLifetimes';
import { relocateRefreshMembers } from '../steps/relocateRefreshMembers';
import { relocateRetiredLifetimes } from '../steps/relocateRetiredLifetimes';
import { resetOutcomeInteractions } from '../steps/resetOutcomeInteractions';
import { retireDepartures } from '../steps/retireDepartures';
import { stageOutcomePublication } from '../steps/stageOutcomePublication';
import { stageOutcomeRefresh } from '../steps/stageOutcomeRefresh';

/**
 * The steps that publish a settled outcome, in phase order (`OutcomeStep.position`), one row per outcome list. Order
 * constraints the rows keep: resets before any rebinding (P1); earlier batch members' pointers moved before this
 * outcome's refresh member is staged, and the member staged before any reading is recorded as installed; departures
 * retired at their previous addresses before relocations move parents (P2); held validator issues moved while the array
 * still has the length it had before the verb; relocated parents at their current addresses before
 * arrivals are bound under them (P3); arrivals bound before they take over what a departed record held; readings before
 * child links, misfit marks and staging (P4 to P7); the child links and the root facts, which tell who edits what and which
 * branches are open, before the shown issues are found anew; the commit number before the misfit index.
 */
export const OUTCOME_STEPS: readonly OutcomeStep[] = [
  { list: 'interactionResets', position: 'P1', publish: resetOutcomeInteractions },
  { list: 'relocations', position: 'P3', publish: relocateRefreshMembers },
  { list: 'touches', position: 'P1', publish: stageOutcomeRefresh },
  { list: 'departures', position: 'P2', publish: retireDepartures },
  { list: 'relocations', position: 'P3', publish: relocateLifetimes },
  { list: 'relocations', position: 'P3', publish: moveHeldIssues },
  { list: 'departures', position: 'P3', publish: relocateRetiredLifetimes },
  { list: 'readings', position: 'P4', publish: installOutcomeReadings },
  { list: 'continuations', position: 'P4', publish: carryContinuations },
  { list: 'childRefs', position: 'P5', publish: linkOutcomeChildren },
  { list: 'inactiveChanges', position: 'P6', publish: publishOutcomeInactiveEntries },
  { list: 'sourceChanges', position: 'P6', publish: publishOutcomeSources },
  { list: 'boundary', position: 'P6', publish: publishOutcomeRuntime },
  { list: 'boundary', position: 'P6', publish: refreshOutcomeIssues },
  { list: 'reports', position: 'P6', publish: deliverOutcomeReports },
  { list: 'misfitNotices', position: 'P6', publish: publishOutcomeMisfits },
  { list: 'boundary', position: 'P7', publish: stageOutcomePublication },
];

/**
 * The steps for an outcome with boundary `none` whose reports are only refused values: the refresh
 * member and the reports, then no commit: the publication is staged only when the operation touched an address while
 * an input emission is open or held or a batch is open, otherwise the settlement events are flushed.
 */
export const UNCHANGED_OUTCOME_STEPS: readonly OutcomeStep[] = [
  { list: 'touches', position: 'P1', publish: stageOutcomeRefresh },
  { list: 'reports', position: 'P6', publish: deliverOutcomeReports },
  { list: 'boundary', position: 'P7', publish: closeUnchangedOutcome },
];
