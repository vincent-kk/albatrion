const scope = { interactionResets: undefined, entering: undefined, touches: [], reports: [], emission: undefined, commits: 1 };
const a = (s, e, r, sc, m) => ({ kind: 'settled', boundary: 'final', ...(s.interactionResets && { interactionResets: s.interactionResets }),
  departures: [], suspensions: [], arrivals: s.entering === 'arrival' ? e : [], resumptions: [], reloads: s.entering === 'reload' ? e : [], relocations: [],
  readingChanges: r, inactiveChanges: [], sourceChanges: sc, interactionClears: [], misfitNotices: m, touches: s.touches, reports: s.reports, ...(s.emission && { emission: s.emission }) });
const b = (s, e, r, sc, m) => ({ kind: 'settled', boundary: 'final', interactionResets: s.interactionResets,
  departures: [], suspensions: [], arrivals: s.entering === 'arrival' ? e : [], resumptions: [], reloads: s.entering === 'reload' ? e : [], relocations: [],
  readingChanges: r, inactiveChanges: [], sourceChanges: sc, interactionClears: [], misfitNotices: m, touches: s.touches, reports: s.reports, emission: s.emission });
for (const [n, f] of [['spreads', a], ['fixed', b], ['spreads', a], ['fixed', b]]) { const R = 200000; const t = performance.now(); for (let i = 0; i < R; i++) f(scope, [], [], [], []); console.log(n, ((performance.now() - t) / R * 1000).toFixed(3), 'us'); }
