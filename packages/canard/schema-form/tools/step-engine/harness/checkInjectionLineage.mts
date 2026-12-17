import assert from 'node:assert/strict';

import { admit } from './injection/model.mjs';
import { admitReactionLayer } from '../../../src/core/engine/processes/settle/processes/propagation/utils/budget/admitReactionLayer.ts';
import { joinReactionAncestry } from '../../../src/core/engine/processes/settle/processes/propagation/utils/budget/joinReactionAncestry.ts';
import type { ReactionAncestry, ReactionLedger, ReactionPath, ReactionRequest } from '../../../src/core/engine/processes/settle/structures/state/types/reactionLineage.ts';

const declaration = '#/properties/rows/items/controls/injectTo';
const otherDeclaration = '#/properties/arm/controls/injectTo';
let layers = 0;
let admittedCalls = 0;
let refusedMembers = 0;

function makeJudge() {
  const ledger: ReactionLedger = { owners: new Map(), groups: new Map() };
  const modelLedger = { owners: new Map(), volumes: new Map() };
  const modelAncestries = new Map<ReactionAncestry, unknown>();
  const modelOrigins = new Map<string, number>();

  return {
    layer(requests: readonly ReactionRequest[]) {
      const reference = requests.map(({ owner, path, schemaPath, inherited, rank }) => ({
        id: owner, d: schemaPath, ks: path, order: rank, birth: inherited && modelAncestries.get(inherited), charge: undefined,
      }));
      for (const { id, ks } of reference) modelOrigins.set(JSON.stringify(ks), id);
      const expected = admit(reference, modelLedger, layers);
      const previous = structuredClone(ledger);
      const actual = admitReactionLayer(ledger, requests, layers++);
      if ('refused' in actual) {
        assert.deepEqual(ledger, previous, 'a refused layer must leave the ledger at its pre-layer boundary');
        const members = actual.refused.map(({ request, origin }) => ({
          path: pointer(request.path), schemaPath: request.schemaPath, ...(origin && { origin: pointer(origin.path) }),
        }));
        assert.deepEqual(members, expected.error);
        refusedMembers += members.length;
        return undefined;
      }
      assert.equal(expected.error, undefined, 'reference refused a layer the core admitted');
      actual.charges.forEach((ancestry, index) => {
        const modelCharge: unknown = reference[index].charge;
        modelAncestries.set(ancestry, modelCharge);
        assert.deepEqual([...ancestry].map(([schemaPath, { count, origin }]) => [
          schemaPath, { count, origin: { id: modelOrigins.get(JSON.stringify(origin.path)), ks: origin.path, layer: origin.layer } },
        ]), [...(modelCharge as Map<string, unknown>)]);
      });
      admittedCalls += actual.charges.length;
      return actual.charges;
    },
  };
}

function pointer(path: ReactionPath) {
  return path.length ? '/' + path.join('/') : '';
}

function request(position: number, inherited?: ReactionAncestry): ReactionRequest {
  return { owner: position, path: ['rows', position], schemaPath: declaration, rank: 1, inherited };
}

{
  const judge = makeJudge();
  let inherited: ReactionAncestry | undefined;
  for (let position = 0; position < 64; position++) inherited = judge.layer([request(position, inherited)])?.[0];
  assert.ok(inherited);
  assert.equal(judge.layer([request(64, inherited)]), undefined);
}

{
  const judge = makeJudge();
  const [first, other] = judge.layer([request(0), request(1)])!;
  const frontier = Array.from({ length: 512 }, (_, i) => request(i + 2, first));
  assert.equal(judge.layer([request(600, other), ...frontier.reverse()]), undefined);
  const allowed = judge.layer([request(600, other), ...frontier.slice(0, 511)]);
  assert.equal(allowed?.length, 512);
  assert.equal(judge.layer([request(700, first)]), undefined);
}

{
  const judge = makeJudge();
  assert.equal(judge.layer(Array.from({ length: 514 }, (_, i) => request(i)))?.length, 514);
}

{
  const judge = makeJudge();
  const [later] = judge.layer([request(20)])!;
  const [earlier, arm] = judge.layer([request(2), { owner: 81, path: ['arm'], schemaPath: otherDeclaration, rank: 0 }])!;
  const [larger] = judge.layer([request(21, later)])!;
  const joined = joinReactionAncestry(joinReactionAncestry(larger, earlier), arm)!;
  assert.deepEqual(joined.get(declaration), { count: 2, origin: { path: ['rows', 2], layer: earlier.get(declaration)!.origin.layer } });
  assert.equal(joined.get(otherDeclaration), arm.get(otherDeclaration));
}

console.log(JSON.stringify({ layers, admittedCalls, refusedMembers }));
