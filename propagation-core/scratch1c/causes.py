import re,sys
O='/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/out/'
tag=sys.argv[1] if len(sys.argv)>1 else 'p1c-prof'
def load(p):
    d={}
    for line in open(p):
        m=re.match(r'([\d.]+) us/op\t(.*)',line.rstrip('\n'))
        if m: d[m.group(2)]=float(m.group(1))
    return d
REM=re.compile(r'applySchemaContribution|mergeEffectiveSchema|applyConstraintKeywords|finalizeEffectiveSchema|describeSchema|retypeSchema|selectSchemaFacets|readRow|ensureEffectiveSchemaCache|normalizeSchema')
SHARED_MERGE=re.compile(r'freezeEffectiveSchema|mergeSchemaContributions|mergeSingleStatic')
COMPILE=re.compile(r'compileFormInput|compileField|bindFieldRules|compileChildren|selectFacets|solveKinds|finalize\.ts|addOccurrence|createGraph|readKindBits|readStaticFlags|resolveRead|bindExpression|readContributionFeature|collectDependencies|markReachable|rankCrossLoops|isRelationNode|collectGateChain')
def cause(k):
    g,rest=k.split(' ',1)
    if REM.search(rest): return 'D publisher schema merge'
    if g=='blueprintInput': return 'B describeBlueprint'
    if g=='engine' and COMPILE.search(rest): return 'C graph compile'
    if g=='engine': return 'F engine mount operation (installInitial, fill, Solve, outcome)'
    if g in('publisher','entries','productPublish'): return 'E publisher and entries mount'
    if g=='oldEdge': return 'B/C old edge compile and publish'
    if g in('productEngine','productOther'):
        if SHARED_MERGE.search(rest): return 'A2 product merge functions (static and runtime share)'
        return 'A product Blueprint build and node tree'
    return 'G other (harness, loader, GC)'
rows={}
for arm in ['new','old']:
    for n in [256,1024]:
        d=load(f'{O}{tag}-{arm}-{n}.txt')
        for k,v in d.items():
            c=cause(k); rows.setdefault(c,{}); rows[c][(arm,n)]=rows[c].get((arm,n),0)+v
print('cause | new 256 us | new 1024 us | new us/field 256 -> 1024 | old 256 | old 1024 | old us/field 256 -> 1024')
for c in sorted(rows):
    r=rows[c]; g=lambda a,n: r.get((a,n),0)
    print(f"{c} | {g('new',256):.0f} | {g('new',1024):.0f} | {g('new',256)/256:.2f} -> {g('new',1024)/1024:.2f} | {g('old',256):.0f} | {g('old',1024):.0f} | {g('old',256)/256:.2f} -> {g('old',1024)/1024:.2f}")
tot={(a,n):sum(r.get((a,n),0) for r in rows.values()) for a in ['new','old'] for n in [256,1024]}
print('total', {k:round(v) for k,v in tot.items()})
