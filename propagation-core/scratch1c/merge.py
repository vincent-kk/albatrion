import sys,re
def load(p):
    d={}
    for line in open(p):
        m=re.match(r'([\d.]+) us/op\t(.*)',line.rstrip('\n'))
        if m: d[m.group(2)]=float(m.group(1))
    return d
O='/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/out/'
tag=sys.argv[1] if len(sys.argv)>1 else 'p1c-prof'
a=load(O+tag+'-new-256.txt');b=load(O+tag+'-new-1024.txt');c=load(O+tag+'-old-256.txt');e=load(O+tag+'-old-1024.txt')
keys=set(a)|set(b)
rows=[]
for k in keys:
    x=a.get(k,0);y=b.get(k,0)
    rows.append((y,x,k))
rows.sort(reverse=True)
grp=sys.argv[2] if len(sys.argv)>2 else None
print('key | new256 | new1024 | us/f 256 | us/f 1024 | x(1024/256) | old256 | old1024')
for y,x,k in rows[:int(sys.argv[3]) if len(sys.argv)>3 else 60]:
    if grp and not k.startswith(grp): continue
    r=y/x if x else float('inf')
    print(f'{k} | {x:.0f} | {y:.0f} | {x/256:.2f} | {y/1024:.2f} | {r:.2f} | {c.get(k,0):.0f} | {e.get(k,0):.0f}')
