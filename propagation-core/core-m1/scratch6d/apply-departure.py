# Probe 6d item 3: part 2's departure mapping (out6b/compileBlueprint.departure-attempt.mts) on today's compileBlueprint,
# to diagnose whether its 15 failures remain after the merge-copy repair (engine.ts copyAt keepUndefined).
import sys
D = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/core-m1/'
p = D + 'p5/compileBlueprint.mts'
s = open(p).read()
pairs = [
("""const SLICE_CONTROLS = ['derived', 'visible', 'readOnly', 'disabled', 'active', 'discriminator', 'resetInteraction'];""",
"""const SLICE_CONTROLS = ['derived', 'visible', 'readOnly', 'disabled', 'active', 'discriminator', 'resetInteraction', 'unsetOnInactive', 'inactiveValue'];"""),
("""    // MODEL 112, 114, 116: flags start visible true, readOnly and disabled false; booleans AND (visible) or OR.""",
"""    // Probe 6b/6d (departure settings, core D2): `unsetOnInactive` and `inactiveValue` are single-valued controls: the
    // last selected declaration containing the key applies, a winning `undefined` supplies none (MODEL 112). A resolver
    // function keeps its name (departure resolvers are not built).
    for (const f of facets) {
      const c = f.schema?.controls;
      if (!c || typeof c !== 'object' || f.scope !== 'node') continue;
      if ('unsetOnInactive' in c) {
        if (c.unsetOnInactive !== undefined && typeof c.unsetOnInactive !== 'boolean') unsupported(`control unsetOnInactive at ${pointer || '/'}`);
        g.unset[id] = c.unsetOnInactive;
      }
      if ('inactiveValue' in c) {
        if (typeof c.inactiveValue === 'function') unsupported(`control inactiveValue at ${pointer || '/'}`);
        g.hasInactiveValue[id] = c.inactiveValue !== undefined;
        g.inactiveValue[id] = c.inactiveValue;
      }
    }
    // MODEL 112, 114, 116: flags start visible true, readOnly and disabled false; booleans AND (visible) or OR."""),
]
for old, new in pairs:
    if s.count(old) != 1: sys.exit(f'{s.count(old)} matches for {old[:60]!r}')
    s = s.replace(old, new)
open(p, 'w').write(s)
print('ok')
