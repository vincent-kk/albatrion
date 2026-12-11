# Probe 6b: allOf (ungated fragments) and gate.active in compileBlueprint; gateLoop name in the router.
p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p5/compileBlueprint.mts'
s = open(p).read()

def rep(old, new):
    global s
    assert old in s, old[:80]
    s = s.replace(old, new)

rep("""  NT_OBJECT, NT_STRING, NT_NUMBER, NT_BOOLEAN, NT_NULL, NT_UNION,
} = core as any;""", """  NT_OBJECT, NT_STRING, NT_NUMBER, NT_BOOLEAN, NT_NULL, NT_UNION, GATE,
} = core as any;""")

rep("""  const options = { mode: 'runtime', isAtomic: bp.isAtomic };""",
    """  const options = { mode: 'runtime', isAtomic: bp.isAtomic };
  // Probe 6b, gate.active: the admission gates of each field occurrence, resolved after the visit (gate occurrences
  // need the host occurrence and the expression's dependencies): [occurrence, pointer, gate list per structural declaration].
  const admissions: [number, string, any[][]][] = [];""")

rep("""      if (decl.gates.length) unsupported(`gate ${decl.gates[0].kind} at ${pointer || '/'}`);""",
    """      // Probe 6b: `active` gates reached through property edges are connected; other kinds and edges keep their names.
      for (const gate of decl.gates) {
        if (gate.kind !== 'active') unsupported(`gate ${gate.kind} at ${pointer || '/'}`);
        for (const edge of gate.hostEdges) if (edge !== 'property') unsupported(`gate edge ${edge} at ${pointer || '/'}`);
        if (gate.appliesWhen?.length) unsupported(`childActive at ${pointer || '/'}`);
      }""")

rep("""    const selected = own;""",
    """    // MODEL 99-100: a gated declaration supplies facets only while selected. Facets that differ by selection need a
    // bundle per selection, not built here: an address whose declarations are not all gated alike keeps a name.
    const gatesKey = (d: any) => d.gates.map((x: any) => x.schemaPath).join('|');
    if (own.some((d: any) => d.gates.length) && own.some((d: any) => gatesKey(d) !== gatesKey(own[0])))
      unsupported(`gate facets at ${pointer || '/'}`);
    if (up < 0 && own.some((d: any) => d.gates.length)) unsupported(`active on the root`);
    const selected = own;""")

rep("""    bundles[id] = bundle;""",
    """    bundles[id] = bundle;
    // MODEL 99: any eligible structural declaration admits the field; an ungated one admits it always.
    const structural = own.filter((d: any) => d.role === 'declaration');
    if (structural.length && structural.every((d: any) => d.gates.length)) admissions.push([id, pointer, structural.map((d: any) => d.gates)]);""")

rep("""    } else unsupported(`expression key ${e.key}`);
  }""",
    """    } else if (e.key !== 'active') unsupported(`expression key ${e.key}`);
  }
  // Probe 6b, gate.active: one gate occurrence per authored condition and host (BlueprintGate.schemaPath; the host is
  // reached from the target by `hostEdges`, types/node.ts:20-30), evaluating the Blueprint's compiled `active`
  // expression at that host; a declaration with several gates admits through their conjunction (types/node.ts:98-99).
  const gateAt = new Map<string, number>();
  const newGate = (pointer: string, owner: number, formula: (view: unknown[]) => unknown, reads: number[]) => {
    const occ = add(GATE, pointer, '', -1, 0);
    g.owner[occ] = owner;
    g.gated[occ] = [];
    g.formula[occ] = formula;
    g.reads[occ] = reads;
    g.hasGate = true;
    return occ;
  };
  const gateOf = (gate: any, target: string): number => {
    let host = target;
    for (let i = 0; i < gate.hostEdges.length; i++) host = host.slice(0, host.lastIndexOf('/'));
    const key = `${gate.schemaPath}\\u0000${host}`;
    const known = gateAt.get(key);
    if (known !== undefined) return known;
    const owner = g.byPointer.get(host)?.[0] ?? unsupported(`gate host ${host || '/'}`);
    let occ: number;
    if (typeof gate.condition === 'boolean') {
      const value = gate.condition;
      occ = newGate(host, owner, () => value, NO_IDS);
    } else {
      const e = bp.expressions.find((x: any) => x.key === 'active' && x.schemaPath === gate.schemaPath && x.hostPath === host)
        ?? unsupported(`gate expression ${gate.schemaPath} at ${host || '/'}`);
      const reads: number[] = e.dependencies.map((dep: string) => {
        if (dep === '@') return contextSlot;
        if (dep.startsWith('@')) unsupported(`context pointer ${dep}`);
        const t = g.byPointer.get(resolvePath(host, dep));
        return t ? t[0] : unsupported(`dependency ${dep} of ${e.schemaPath}`);
      });
      const args = new Array(reads.length);
      const evaluate = e.evaluate;
      occ = newGate(host, owner, (view: unknown[]) => {
        counters.cells++;
        for (let i = 0; i < reads.length; i++) args[i] = view[reads[i]];
        return evaluate(args);
      }, [...new Set(reads)]);
    }
    gateAt.set(key, occ);
    return occ;
  };
  for (const [id, pointer, lists] of admissions) {
    const branch: number[] = [];
    for (const list of lists) {
      const parts = list.map((gate: any) => gateOf(gate, pointer));
      let occ = parts[0];
      if (parts.length > 1) {
        const key = `and\\u0000${parts.join(',')}`;
        occ = gateAt.get(key) ?? newGate(pointer, id, (view: unknown[]) => parts.every((x: number) => view[x] === true), [...new Set(parts)] as number[]);
        gateAt.set(key, occ);
      }
      if (!branch.includes(occ)) branch.push(occ);
    }
    g.branchGates[id] = branch;
    for (const occ of branch) g.gated[occ] = [...g.gated[occ], id];
  }""")

# Q1 refusals (gate loop, N1) are routed by name, not refused (brief item 4).
rep("""  finalize(g as Graph, false, new Set());""",
    """  try {
    finalize(g as Graph, false, new Set());
  } catch (error) {
    if (error instanceof Error && /^refused: gate loop/.test(error.message)) unsupported(`gate loop (${error.message.slice(18, 80)})`);
    throw error;
  }""")
open(p, 'w').write(s)

p = '/Users/Vincent/Workspace/albatrion-union-design/step-engine/probe-core-6b/p6/router.mts'
s = open(p).read()
rep("""    [/^literal kind evidence/""", """    [/^gate loop/, 'gateLoop'], [/^gate facets/, 'gateFacets'], [/^gate edge/, 'gateEdge'], [/^gate expression/, 'gateExpression'], [/^active on the root/, 'rootActive'],
    [/^literal kind evidence/""")
open(p, 'w').write(s)
print('ok')
