// The prover's eight scenes (section 8 of its review of the one-rule design), each pinned on what
// the present code does, with judge W's comparison running in every Solve. A scene the prover's
// form does not reach has a variant beside it (2b, 2c, 4b, 5b, 5c, 8b to 8d); every Solve's facts
// are pinned whole in PROVER_FACTS, and each claim is asserted on the values it names.
import { describe, expect, it, vi } from 'vitest';

import { createProverScenes } from './fixtures/claims/createProverScenes';
import { type ClaimObservation, observeClaims } from './fixtures/claims/observeClaims';
import { PROVER_FACTS } from './fixtures/claims/proverPins';
import { dumpObserved } from './fixtures/fullWalk/observeSceneFacts';

// Hoisted above every import, so the engine mocks install before any engine module loads.
await vi.hoisted(() => import('./fixtures/fullWalk/installFullWalkProbe'));
await vi.hoisted(() => import('./fixtures/claims/installClaimsProbe'));

const scenes = createProverScenes();
const observations = new Map<string, Promise<ClaimObservation>>();

/** Run one scene once; later tests reuse the observation. */
const observe = (number: string) => {
  let observation = observations.get(number);
  if (!observation) {
    const { scene, pointers } = scenes[number];
    observation = observeClaims(scene, pointers);
    observations.set(number, observation);
  }
  return observation;
};

/** The facts of one Solve of one scene. */
const solveOf = async (number: string, label: string) => {
  const solve = (await observe(number)).solves[label];
  if (!solve) throw new Error(`scene ${number} has no Solve ${label}`);
  return solve;
};

describe('the prover scenes on the present code, W in every Solve', () => {
  it.each(Object.keys(scenes))('scene %s', async (number) => {
    const { solves, differences } = await observe(number);
    dumpObserved(number, solves);
    expect(differences).toEqual([]);
    expect(solves).toEqual(PROVER_FACTS[number]);
  });
});

describe('8.1 masked derived removal', () => {
  it('confirms the claim: when the gate that declares the formula turns off, the evaluation reports changed false', async () => {
    const solve = await solveOf('1', '1 /on <- false solve 1');
    expect(solve.evaluations).toEqual(['/d changed false isFormula none']);
  });

  it('refutes the claim: the journal still names /d (computed and registerTargets), the key advance is pushed and settings.derived is gone', async () => {
    const before = await solveOf('1', 'load solve 1');
    const solve = await solveOf('1', '1 /on <- false solve 1');
    expect(solve.computedAtStart).toContain('/d');
    expect(solve.registerTargetsAtStart).toEqual(['/d']);
    expect(solve.derivedAdvance).toEqual(['/d key undefined']);
    expect(before.detail).toContain('/d settings.derived "#/allOf/0/properties/d/controls/derived"');
    expect(solve.detail.filter((line) => line.startsWith('/d settings.derived'))).toEqual([]);
    expect(solve.detail).toContain(
      '/d new reading; content selectedDeclarationIds,settings; identity only types,rank,flags,injectDeclarations,context,departure',
    );
  });
});

describe('8.2 the held formula cell', () => {
  it('not reached in the prover form: loaded with d equal to its formula, the register is isFormula false in both Solves', async () => {
    expect((await solveOf('2', 'load solve 1')).detail).toContain('/d register isFormula false value 1 error false');
    const solve = await solveOf('2', '1 /b <- 1 solve 1');
    expect(solve.detail).toContain('/d register isFormula false value 1 error false');
    expect(solve.computedAtStart).toEqual(['/b']);
  });

  it('refutes the claim: isFormula goes true to false at an unrelated write through an evaluation, and the journal names /d (2b, 2c)', async () => {
    expect((await solveOf('2b', 'load solve 1')).detail).toContain('/d register isFormula true value 1 error false');
    const solve = await solveOf('2b', '1 /b <- 1 solve 1');
    expect(solve.evaluations).toEqual(['/d changed true isFormula false']);
    expect(solve.computedAtStart).toEqual(['/d', '/b']);
    expect(solve.registerTargetsAtStart).toEqual(['/d']);
    const written = await solveOf('2c', '1 /a <- 2 solve 1');
    expect(written.detail).toContain('/d register isFormula true value 2 error false');
    expect(written.derivedAdvance).toEqual(['/d value 2']);
    const next = await solveOf('2c', '2 /b <- 1 solve 1');
    expect(next.evaluations).toEqual(['/d changed true isFormula false']);
    expect(next.registerTargetsAtStart).toEqual(['/d']);
  });

  it('confirms the claim: through a held loop replay the cell goes true to false with no evaluation and outside registerTargets (4b)', async () => {
    expect((await solveOf('4b', 'load solve 1')).detail).toContain('/x register isFormula true value 0 error false');
    const solve = await solveOf('4b', '1 /n <- 2 solve 1');
    expect(solve.replays).toEqual(['/x,/y replayed true', '/x,/y replayed true']);
    expect(solve.evaluations.filter((line) => !line.startsWith('/list'))).toEqual([]);
    expect(solve.detail).toContain('/x register isFormula false value 0 error false');
    expect(solve.detail).toContain('/y register isFormula false value 0 error false');
    expect(solve.registerTargetsAtStart).toEqual(['/list']);
    expect(solve.computedAtStart).toEqual(['/n', '/x', '/y', '/list']);
  });

  it('no member of the reading and no emitted list differs between the two Solves: the readings are kept and no advance names the cell (2b, 2c, 4b)', async () => {
    for (const [number, label, pointer] of [
      ['2b', '1 /b <- 1 solve 1', '/d'],
      ['2c', '2 /b <- 1 solve 1', '/d'],
      ['4b', '1 /n <- 2 solve 1', '/x'],
      ['4b', '1 /n <- 2 solve 1', '/y'],
    ] as const) {
      const solve = await solveOf(number, label);
      expect(solve.detail).toContain(`${pointer} reading kept`);
      expect(solve.derivedAdvance.filter((line) => line.startsWith(`${pointer} `))).toEqual([]);
      expect(solve.lineageAdvances.filter((line) => line.endsWith(` ${pointer}`))).toEqual([]);
    }
  });
});

describe('8.3 a derived value that differs only in key order', () => {
  it('refutes the claim: sameComputation answers false (its previous register is masked), the result is already in key order a,b, and the reading value keeps that order with new identity', async () => {
    const solve = await solveOf('3', '1 /flip <- true solve 1');
    expect(solve.detail).toContain('sameComputation #/properties/d/controls/derived false; previous none; result keys a,b');
    expect(solve.detail).toContain('/d value keys a,b');
    expect(solve.evaluations).toEqual(['/d changed true isFormula true']);
    expect(solve.derivedAdvance).toEqual(['/d value {"a":1,"b":2}']);
    expect(solve.detail).toContain(
      '/d new reading; content -; identity only types,selectedDeclarationIds,settings,value,localOutput,flags,output,injectDeclarations,context,departure',
    );
  });
});

describe('8.4 loop replay across layouts', () => {
  it('confirms the claim: a replayed loop in a Solve of two layouts leaves its targets out of registerTargets (4b); a loop the write reaches is evaluated and named (4)', async () => {
    const replayed = await solveOf('4b', '1 /n <- 2 solve 1');
    expect(replayed.layouts).toBe(2);
    expect(replayed.registerTargetsAtStart).toEqual(['/list']);
    const evaluated = await solveOf('4', '1 /n <- 2 solve 1');
    expect(evaluated.layouts).toBe(2);
    expect(evaluated.replays).toEqual(['/x,/y replayed false', '/x,/y replayed false']);
    expect(evaluated.registerTargetsAtStart).toEqual(['/x', '/y', '/list']);
  });
});

describe('8.5 a recursive demand across three Solves', () => {
  it('confirms the claim: the demanded places are charged in the load only; the two later Solves have no demand and no charged advance (5c)', async () => {
    const load = await solveOf('5c', 'load solve 1');
    expect(load.lineageAdvances.filter((line) => line.startsWith('charged'))).toEqual([
      'charged /node/next',
      'charged /node/next/next',
    ]);
    expect(load.detail.filter((line) => line.startsWith('demand ')).map((line) => line.slice(0, line.indexOf(' {')))).toEqual([
      'demand /node/next/next',
      'demand /node/next/next/next',
    ]);
    for (const label of ['1 /other <- 1 solve 1', '2 /other <- 2 solve 1']) {
      const solve = await solveOf('5c', label);
      expect(solve.lineageAdvances.filter((line) => line.startsWith('charged'))).toEqual([]);
      expect(solve.detail.filter((line) => line.startsWith('demand '))).toEqual([]);
    }
  });

  it('not reached in the prover form: a recursive object with no demanding gate is never charged (5, 5b)', async () => {
    for (const number of ['5', '5b'])
      for (const solve of Object.values((await observe(number)).solves)) {
        expect(solve.lineageAdvances.filter((line) => line.startsWith('charged'))).toEqual([]);
        expect(solve.detail.filter((line) => line.startsWith('demand '))).toEqual([]);
      }
  });
});

describe("8.6 two lifetimes at one pointer: property '0' and item 0", () => {
  it('confirms the claim: the walk takes two frames at /m/0 and the journal names one pointer for both the departed and the entered lifetime', async () => {
    const solve = await solveOf('6', '1 /m <- ["b"] solve 1');
    expect(solve.detail.filter((line) => line.startsWith('/m/0 frame'))).toEqual([
      '/m/0 frame live false canAllocate true overwritten false',
      '/m/0 frame live true canAllocate true overwritten false',
    ]);
    expect(solve.detail).toContain('departed #3 at /m/0');
    expect(solve.readings['/m/0']).toBe('#4 parent 2 output "b" localOutput "b"');
    expect(solve.detail).toContain('journal.entered /m/0');
    expect(solve.detail).toContain('journal.departed /m/0');
  });

  it('no view holds two live lifetimes at /m/0', async () => {
    for (const solve of Object.values((await observe('6')).solves))
      expect(solve.detail.filter((line) => line.startsWith('/m/0 lifetimes') && line.includes(','))).toEqual([]);
  });
});

describe('8.7 a mid-walk opening', () => {
  it('confirms the claim: in the Solve that opens /host, loadTypes holds /host and the fields after it, not /before', async () => {
    const solve = await solveOf('7', '1 /on <- false solve 1');
    expect(solve.detail).toContain('loadTypes /host,/host/k,/after');
  });
});

describe('8.8 a not live field with a node-type transition', () => {
  it('not reached: no transition advance and no frame with refused allocation in 8 and 8b to 8d; the journal names each not live occurrence', async () => {
    for (const number of ['8', '8b', '8c', '8d'])
      for (const solve of Object.values((await observe(number)).solves)) {
        expect(solve.lineageAdvances.filter((line) => line.startsWith('transition'))).toEqual([]);
        expect(solve.detail.filter((line) => line.includes('canAllocate false'))).toEqual([]);
        const notLive = solve.notLiveFrames.filter((pointer) => !solve.computedAtStart.includes(pointer));
        expect(notLive).toEqual([]);
      }
  });

  it('the nearest refused allocation: a child of a not live recursive place at the load (5), with no transition', async () => {
    const solve = await solveOf('5', 'load solve 1');
    expect(solve.detail).toContain('/node/next/tag frame live false canAllocate false overwritten false');
    expect(solve.lineageAdvances.filter((line) => line.startsWith('transition'))).toEqual([]);
  });
});
