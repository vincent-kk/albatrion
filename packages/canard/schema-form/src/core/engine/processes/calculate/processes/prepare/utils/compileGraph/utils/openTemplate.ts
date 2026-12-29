import type { Standing } from '../../../../../../../foundations/utils/ranks/standing';
import type { EdgeInput } from '../../../../../structures/contract/types/graphInput';
import type { CompileUnit } from '../../../types/compileUnit';
import type { TemplateRequest } from '../../../types/templatePlace';
import { bindTemplateRoot } from './bindTemplateRoot';
import { readRankedWay } from './bindTemplateRoot/utils/readRankedWay';
import { createGraph } from './createGraph';
import { indexReferredRoots } from './openTemplate/indexReferredRoots';
import { readStanding } from '../../../../../structures/contract/utils/declarations/readStanding';

/** Begins no rank. Its target has the rank of a bare reference, and everything below comes from the target. */
const NO_STANDING: Standing = { rank: [-1], depths: [] };

/** The unit of a template, with the edges its root has to be compiled from when no other place did so before. */
interface OpenedTemplate {
  readonly template: CompileUnit;
  readonly owners?: readonly EdgeInput[];
}

/**
 * Find the template that answers a request, or open a unit for it. Every row and every recursive property goes this way, so
 * places that ask for the same share one template whatever conditions stand around them.
 * @param unit - The unit that uses the template; gains what it has to answer.
 * @param request - What it uses the template for.
 * @param units - Every unit, outermost first; gains a new one.
 * @param region - What a unit below a recursive property has beside the others.
 */
export function openTemplate(
  unit: CompileUnit,
  request: TemplateRequest,
  units: CompileUnit[],
  region?: Pick<CompileUnit, 'isPropertyRegion'>,
): OpenedTemplate {
  const { compilation, compareContributions } = unit;
  const { id, position, candidates } = request;
  const { owners, questions, rootOrder, sites, applies, key } = bindTemplateRoot(
    unit,
    request,
    region !== undefined,
  );
  const places = (unit.places ??= []);
  const place = { id, position, questions, candidates, sites, applies };
  const known = compilation.templates.get(key);
  if (known) {
    places.push({ ...place, template: known });
    (known.users ??= []).push(unit);
    return { template: known };
  }
  // What the place brings by several ways is one declaration here, and that is what the fields below hold. Each way costs what
  // it has to be compared with.
  compilation.countRepeat(
    owners.flatMap(({ contributions }) =>
      contributions.map(({ schemaPath }) => schemaPath),
    ),
    questions.filter(({ standing }) => standing).length,
  );
  const template: CompileUnit = {
    compareContributions,
    compilation,
    graph: createGraph(),
    parent: unit,
    parentOccurrence: region ? unit.graph.parent[id] : id,
    ...region,
    owners,
    rootStandings: sites.map((site) => {
      const { isBare, contributions } = readRankedWay(site);
      return isBare ? NO_STANDING : readStanding(compilation, contributions[0]);
    }),
    referredRoots: indexReferredRoots(sites),
    rootOrder,
    drafts: [],
    holders: [],
    sites: new Map(),
  };
  compilation.templates.set(key, template);
  units.push(template);
  places.push({ ...place, template });
  return { template, owners };
}
