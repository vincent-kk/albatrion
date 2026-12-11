# usage: newfail.py <old.json> <new.json> -- tests passing in old and failing in new (and the reverse count)
import json,sys
def st(p):
  r={}
  for f in json.load(open(p))['testResults']:
    for a in f['assertionResults']: r[(f['name'],a['fullName'])]=(a['status'],(a.get('failureMessages') or [''])[0].split('\n')[0][:200])
  return r
o,n=st(sys.argv[1]),st(sys.argv[2])
newf=[k for k in n if n[k][0]=='failed' and o.get(k,('?',))[0]=='passed']
fixed=[k for k in n if n[k][0]=='passed' and o.get(k,('?',))[0]=='failed']
print('newly failing',len(newf),'newly passing',len(fixed))
for k in newf: print('NEWFAIL',k[0].split('schema-form/')[1],'::',k[1][:120],'\n   ',n[k][1])
