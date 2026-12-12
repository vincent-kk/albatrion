"""Generate the two tables of the gates rule from the code and check them against the authored map.

DEP: every reader of a thing a contribution selection decides.  SRC: every writer of an input of the inactive listing.
Usage: python3 gates_tables.py <settle dir> <map.tsv> <out.md>
Exit 1 when the code holds an element the map does not classify, when the map names an element the code lacks,
or when a generated (variable, reader file) or (input, writer file) pair has no authored row (or the reverse).

Map lines, tab separated ('#' starts a comment):
  C <ContributionInput member> <variable | key>
  F <FieldFacts field>         <variable | static>
  G <Graph column>             <variable | static>
  I <Form column>              <input | none>
  R <variable> <reader file>   <when> <action on a gate-only change>
  W <input>    <writer file>   <slots affected>
  H <helper file> <variable | input> <R | W>   every file that calls the helper's function is a reader or a writer too
  M <Reading or SchemaSite member> <variable>  every publish or entries file that reads the member is a reader too
  X <input> <writer file> <why the script cannot see it>   a hand-authored writer pair (it still needs its W row)

Blind spot, stated: a write through a column passed as a value (undoEntry's `column[at] = value`, called by rollback and
selectCheckpoint) is not seen; rollback restores every column and is authored as W rows by hand.
"""
import os
import re
import sys
from collections import defaultdict

STAGES = ('propagation', 'publish', 'entries')
# A Graph is held under these names in the code: g, G, T, T0, graph, xGraph, tmpl[..], form.tmpl[..], template[..], prefix[..][..].
GRAPH_RECEIVER = r'(\b(g|G|T\d?|graph|\w*Graph|item|inner|outer)|\b\w*[tT]mpl(\[[^\]]*\])?|\btemplate\[[^\]]*\]|\bprefix\[[^\]]*\](\[[^\]]*\])?)'


def after_index(text: str, head: str) -> list[str]:
    """For every `head[` in the text, return what follows the bracket that closes it (brackets balanced)."""
    rest = []
    for found in re.finditer(head + r'\[', text):
        depth, at = 1, found.end()
        while at < len(text) and depth:
            depth += {'[': 1, ']': -1}.get(text[at], 0)
            at += 1
        if not depth:
            rest.append(text[at:])
    return rest


WRITE_AFTER = re.compile(r'\s*([-+*/|&?]{0,2}=[^=>]|\+\+|--|\.(push|splice|pop|shift|unshift)\(|\.length\s*=[^=])')


def writes(text: str, head: str) -> bool:
    return any(WRITE_AFTER.match(rest) for rest in after_index(text, head))


def members(path: str, interface: str) -> list[str]:
    text = open(path).read()
    body = re.search(r'export interface ' + interface + r'\b[^{]*\{(.*?)\n\}', text, re.S).group(1)
    return re.findall(r'^  (?:readonly )?([A-Za-z]+)\??:', body, re.M)


def sources(root: str):
    for stage in STAGES:
        for folder, _, files in os.walk(os.path.join(root, stage)):
            if '__tests__' in folder:
                continue
            for name in files:
                if name.endswith('.ts'):
                    path = os.path.join(folder, name)
                    yield stage, name, open(path).read().split('\n')


def main() -> int:
    root, map_path, out_path = sys.argv[1:4]
    contrib = members(f'{root}/types/engineContract/formInput.ts', 'ContributionInput')
    facts = members(f'{root}/propagation/types/compiledForm.ts', 'FieldFacts')
    gcols = members(f'{root}/propagation/types/graph.ts', 'Graph')
    fcols = members(f'{root}/propagation/types/form.ts', 'Form')
    code = {'C': contrib, 'F': facts, 'G': gcols, 'I': fcols}
    cls = {k: {} for k in code}
    rows_r, rows_w = {}, {}
    helpers, reading, unseen = [], {}, []
    for line in open(map_path):
        line = line.rstrip('\n')
        if not line or line.startswith('#'):
            continue
        p = line.split('\t')
        if p[0] in cls:
            cls[p[0]][p[1]] = p[2]
        elif p[0] == 'R':
            rows_r[(p[1], p[2])] = (p[3], p[4])
        elif p[0] == 'W':
            rows_w[(p[1], p[2])] = p[3]
        elif p[0] == 'H':
            helpers.append((p[1], p[2], p[3]))
        elif p[0] == 'M':
            reading[p[1]] = p[2]
        elif p[0] == 'X':
            unseen.append((p[1], p[2]))
    errors = []
    for k, names in code.items():
        for n in names:
            if n not in cls[k]:
                errors.append(f'{k} {n}: in the code, not classified in the map')
        for n in cls[k]:
            if n not in names:
                errors.append(f'{k} {n}: in the map, not in the code')
    var_fields = defaultdict(list)
    for n, v in cls['F'].items():
        if v != 'static':
            var_fields[v].append(n)
    var_cols = defaultdict(list)
    for n, v in cls['G'].items():
        if v != 'static':
            var_cols[v].append(n)
    in_cols = defaultdict(list)
    for n, v in cls['I'].items():
        if v != 'none':
            in_cols[v].append(n)
    readers, writers = defaultdict(list), defaultdict(list)
    for stage, name, lines in sources(root):
        aliases = {}
        for no, text in enumerate(lines, 1):
            found = re.search(r'\b(?:const|let)\s+(\w+)\s*=\s*form\.(\w+)\[', text)
            if found:
                aliases[found.group(1)] = found.group(2)
            for helper, target, side in helpers:
                stem = helper[:-3]
                if name != helper and re.search(r'\b' + stem + r'\(', text) and not re.match(r'\s*(import|export)\b', text):
                    (readers if side == 'R' else writers)[(target, name)].append(f'{stage}:{no} calls {stem}')
            if stage != 'propagation':
                for member, v in reading.items():
                    if re.search(r'\b(reading|site|field|next|previous|prev)\??\.' + member + r'\b', text):
                        readers[(v, name)].append(f'{stage}:{no} reading.{member}')
            if text.lstrip().startswith(('*', '/*', '//')):
                continue
            for v, fields in var_fields.items():
                for f in fields:
                    if re.search(r'(facts|readFacts\([^)]*\)|fields\[[^\]]*\])\??\.' + f + r'\b', text):
                        readers[(v, name)].append(f'{stage}:{no} facts.{f}')
            for v, cols in var_cols.items():
                for c in cols:
                    hits = len(re.findall(GRAPH_RECEIVER + r'\.' + c + r'\b', text))
                    own = sum(1 for rest in after_index(text, GRAPH_RECEIVER + r'\.' + c) if WRITE_AFTER.match(rest))
                    own += len(re.findall(GRAPH_RECEIVER + r'\.' + c + r'\.push\(', text))
                    if hits > own:
                        readers[(v, name)].append(f'{stage}:{no} graph.{c}')
            for cols in var_cols.values():
                for c in cols:
                    every = len(re.findall(r'(?<![\w.])(?!form\.' + c + r'\b)[\w.]+(?:\[[^\]]*\])*\.' + c + r'\[', text))
                    known = len(re.findall(GRAPH_RECEIVER + r'\.' + c + r'\[', text)) + len(re.findall(r'\bform\.' + c + r'\[', text))
                    if every > known and stage == 'propagation':
                        errors.append(f'receiver not recognized for column {c}: {name}:{no}: {text.strip()[:90]}')
            for i, cols in in_cols.items():
                for c in cols:
                    if writes(text, r'\bform\.' + c) or any(col == c and (writes(text, r'\b' + al) or re.search(r'\b' + al + r'(\.(push|splice|pop|shift|unshift)\(|\.length\s*=[^=])', text)) for al, col in aliases.items()):
                        writers[(i, name)].append(f'{stage}:{no} form.{c}')
                    elif re.search(r'\bform\.' + c + r'\s*=[^=]|\bform\.' + c + r'(\[[^\]]*\])?\.(push|splice|pop|shift|unshift)\(|\bform\.' + c + r'(\[[^\]]*\])?\.length\s*=', text):
                        writers[(i, name)].append(f'{stage}:{no} form.{c}')
                    elif re.search(r'=\s*form\.' + c + r'\s*[;,)]', text):
                        writers[(i, name)].append(f'{stage}:{no} alias of form.{c}')
    for pair in unseen:
        writers[pair].append('hand-authored (X line)')
    for pair in readers:
        if pair not in rows_r:
            errors.append(f'R {pair[0]} {pair[1]}: a reader in the code with no authored row ({readers[pair][0]})')
    for pair in rows_r:
        if pair not in readers:
            errors.append(f'R {pair[0]} {pair[1]}: an authored row with no reader in the code')
    for pair in writers:
        if pair not in rows_w:
            errors.append(f'W {pair[0]} {pair[1]}: a writer in the code with no authored row ({writers[pair][0]})')
    for pair in rows_w:
        if pair not in writers:
            errors.append(f'W {pair[0]} {pair[1]}: an authored row with no writer in the code')
    with open(out_path, 'w') as out:
        out.write('# Generated by scripts/gates_tables.py from the code; never edited by hand\n\n')
        out.write(f'ContributionInput members {len(contrib)}; FieldFacts fields {len(facts)}; Graph columns {len(gcols)}; Form columns {len(fcols)}\n\n')
        out.write('## DEP: (variable, reader) with the lines that read\n\n| variable | reader | when | action on a gate-only change | lines |\n|---|---|---|---|---|\n')
        for pair in sorted(readers):
            when, action = rows_r.get(pair, ('MISSING', 'MISSING'))
            out.write(f'| {pair[0]} | {pair[1]} | {when} | {action} | {"; ".join(readers[pair][:6])} |\n')
        out.write('\n## SRC: (input, writer) with the lines that write\n\n| input | writer | slots affected | lines |\n|---|---|---|---|\n')
        for pair in sorted(writers):
            out.write(f'| {pair[0]} | {pair[1]} | {rows_w.get(pair, "MISSING")} | {"; ".join(writers[pair][:6])} |\n')
        out.write(f'\n## Check\n\n{len(errors)} errors\n\n' + '\n'.join(f'- {e}' for e in errors) + '\n')
    print(f'members C {len(contrib)} F {len(facts)} G {len(gcols)} I {len(fcols)}; reader pairs {len(readers)}; writer pairs {len(writers)}; errors {len(errors)}')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
