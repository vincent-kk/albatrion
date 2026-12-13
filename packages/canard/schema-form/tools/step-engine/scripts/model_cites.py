"""Usage: python3 model_cites.py <settle dir> <MODEL.md>
Lists every citation of a model line (MODEL n, MODEL n-m, MODEL.md:n, M:n) in the .ts and .md files of the source whose
cited line cannot state a rule: a blank line, a code fence, or a heading (a line inside a fenced block is a formula of
the model and is a valid target). Exits 1 when
any exists. It cannot tell whether a prose line says what the comment claims: that reading is a reviewer's."""
import os, re, sys
root, model = sys.argv[1].rstrip('/'), sys.argv[2]
lines = open(model).read().split('\n')
kind = {}
fenced = False
for n, text in enumerate(lines, 1):
    s = text.strip()
    if s.startswith('```'):
        kind[n] = 'code fence'; fenced = not fenced; continue
    kind[n] = '' if fenced else 'blank' if not s else 'heading' if s.startswith('#') else ''
cite = re.compile(r'(?:MODEL(?:\.md)?(?: lines?)?[ :]|\bM:)\s*((?:\d+(?:\s*[-–]\s*\d+)?)(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*)')
bad = total = 0
for d, dirs, files in os.walk(root):
    dirs[:] = [x for x in dirs if x != 'node_modules']
    for f in sorted(files):
        if not f.endswith(('.ts', '.md')): continue
        p = os.path.join(d, f)
        for i, text in enumerate(open(p, errors='replace').read().split('\n'), 1):
            for m in cite.finditer(text):
                for part in re.split(r'\s*,\s*', m.group(1)):
                    nums = [int(x) for x in re.split(r'\s*[-–]\s*', part)]
                    total += 1
                    span = range(nums[0], nums[-1] + 1)
                    if any(n > len(lines) for n in span): why = 'beyond the last line'
                    elif all(kind.get(n) for n in span): why = kind[nums[0]]
                    else: why = ''
                    if why:
                        bad += 1; print(f'{os.path.relpath(p, root)}:{i}: MODEL {part}: {why}')
print(f'citations {total}, at a line that states no rule {bad}')
sys.exit(1 if bad else 0)
