"""H5: builds the itch.io upload, dist/broceliande-itch-<GAME_VERSION>.zip.

The ZIP holds the game with index.html at its root, everything it needs and nothing of the
development kit (see LEAVE_OUT), with RELEASE set to true in its copy of js/release.js (the repo is
never changed). Before zipping it checks, and stops with a clear message on any failure:
  - every file the game loads (the data tabs, the map files and their backgrounds, the sprites,
    ground textures and portraits the data names, every JS module, index.html's files) exists with
    exactly the same upper and lower case as it is referenced (itch's servers are case-sensitive,
    unlike Windows);
  - no localhost address, file:// URL or drive path anywhere in the code;
  - every path in the code is relative (none starts with "/"), so the game works from any folder.
At the end it prints the ZIP's size and file count.

Run it from anywhere: py -3 tools/build_itch.py (or double-click tools/build_itch.bat).
"""

import csv
import io
import json
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')

# What the release leaves out (H1): the map editor, the tools, the docs, planning notes, the live
# sheet's addresses, the project's own notes and git, and anything generated.
LEAVE_OUT_DIRS = {'editor', 'tools', 'docs', 'dist', '.git', '.claude', '__pycache__'}
LEAVE_OUT_FILES = {
    'editor.html', 'README.md', 'CLAUDE.md', '.gitignore', '.gitattributes',
    'data/narrative/introductions.csv', 'data/sheet_sources.json',
}
CODE_EXT = ('.js', '.html', '.css')
RELEASE_FILE = 'js/release.js'
RELEASE_DEV = 'export const RELEASE = false;'
RELEASE_ON = 'export const RELEASE = true;'


class BuildError(Exception):
    pass


def rel(path):
    return os.path.relpath(path, ROOT).replace('\\', '/')


def read(relpath):
    with open(os.path.join(ROOT, relpath), encoding='utf-8') as f:
        return f.read()


def rows(relpath):
    with open(os.path.join(ROOT, relpath), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


# ---------------------------------------------------------------------------
# The files to ship
# ---------------------------------------------------------------------------
def shipped_files():
    out = []
    for folder, dirs, files in os.walk(ROOT):
        dirs[:] = sorted(d for d in dirs if d not in LEAVE_OUT_DIRS and not (folder == ROOT and d.startswith('.')))
        for name in sorted(files):
            path = rel(os.path.join(folder, name))
            if path in LEAVE_OUT_FILES or name.endswith(('.bak', '.pyc')) or (folder == ROOT and name.startswith('.')):
                continue
            out.append(path)
    return out


# ---------------------------------------------------------------------------
# Check: every loaded file exists with exactly this case
# ---------------------------------------------------------------------------
def exists_exact(relpath):
    """Whether relpath exists, every folder and file name matching in case."""
    here = ROOT
    for part in relpath.split('/'):
        if part in ('', '.'):
            continue
        try:
            names = os.listdir(here)
        except OSError:
            return False
        if part not in names:
            return False
        here = os.path.join(here, part)
    return True


def case_hint(relpath):
    """What the file is called on disk, if only its case differs."""
    here = ROOT
    found = []
    for part in relpath.split('/'):
        try:
            names = os.listdir(here)
        except OSError:
            return None
        match = next((n for n in names if n.lower() == part.lower()), None)
        if match is None:
            return None
        found.append(match)
        here = os.path.join(here, match)
    return '/'.join(found)


def tab_names(schema, const):
    """The top-level keys of `export const <const> = { ... };` in js/data/schema.js."""
    m = re.search(r'export const ' + const + r' = \{\n(.*?)\n\};', schema, re.S)
    if not m:
        raise BuildError(f'could not find {const} in js/data/schema.js')
    return re.findall(r'^  ([a-zA-Z]+): \{', m.group(1), re.M)


def module_refs(relpath, text):
    """The relative module paths a JS file imports (static and dynamic), resolved from its folder."""
    base = os.path.dirname(relpath)
    found = re.findall(r"""(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.{1,2}/[^'"]+)['"]""", text)
    return [os.path.normpath(os.path.join(base, f)).replace('\\', '/') for f in found]


def loaded_files():
    """{ path: what refers to it } for every file the game loads."""
    refs = {}
    add = lambda path, why: refs.setdefault(path, why)
    schema = read('js/data/schema.js')
    for tab in tab_names(schema, 'TABS'):
        add(f'data/{tab}.csv', 'a data tab (js/data/schema.js TABS)')
    for tab in tab_names(schema, 'NARRATIVE_TABS'):
        add(f'data/narrative/{tab}.csv', 'a narrative tab (js/data/schema.js NARRATIVE_TABS)')
    for r in rows('data/levels.csv'):
        if r.get('id') and r.get('nodeType') != 'village':
            add(f'data/maps/{r["id"]}.json', f'levels tab, level {r["id"]}')
            path = os.path.join(ROOT, 'data', 'maps', f'{r["id"]}.json')
            if os.path.exists(path):
                with open(path, encoding='utf-8') as f:
                    bg = json.load(f).get('backgroundImage')
                if bg:
                    add(f'data/maps/backgrounds/{bg}', f'data/maps/{r["id"]}.json backgroundImage')
    for r in rows('data/sprites.csv'):
        if r.get('file'):
            add(f'assets/sprites/{r["file"]}', f'sprites tab, {r["id"]}')
    for r in rows('data/groundTextures.csv'):
        for layer in ('ground', 'patchA', 'patchB', 'lane', 'mire'):
            if r.get(layer):
                add(f'assets/textures/{r[layer]}', f'groundTextures tab, {r["id"]} {layer}')
    for r in rows('data/narrative/characters.csv'):
        if r.get('portrait'):
            add(f'data/narrative/portraits/{r["portrait"]}', f'narrative characters tab, {r["id"]}')
    html = read('index.html')
    for src in re.findall(r'''(?:src|href)=["']([^"'#:]+)["']''', html):
        add(src.lstrip('./'), 'index.html')
    # Every module reachable from js/boot.js, following imports.
    todo = ['js/boot.js']
    seen = set()
    while todo:
        path = todo.pop()
        if path in seen:
            continue
        seen.add(path)
        if not exists_exact(path):
            continue  # reported below
        for target in module_refs(path, read(path)):
            add(target, f'imported by {path}')
            todo.append(target)
    return refs


def check_loaded_files(problems):
    refs = loaded_files()
    for path, why in sorted(refs.items()):
        if exists_exact(path):
            continue
        hint = case_hint(path)
        if hint:
            problems.append(f'{path} ({why}) is spelt {hint} on disk: the case must match exactly, as web servers are case-sensitive')
        else:
            problems.append(f'{path} ({why}) does not exist')
    return refs


# ---------------------------------------------------------------------------
# Check: no localhost, file:// or drive paths, and no root-absolute paths in the code
# ---------------------------------------------------------------------------
LOCAL_ADDRESS = re.compile(r'localhost|127\.0\.0\.1|0\.0\.0\.0|file://|\b[A-Za-z]:[\\/][A-Za-z]', re.I)
# A quoted path starting with "/" (e.g. '/js/x.js', "/data/..."), or src/href/url() starting with "/".
ROOT_PATH = re.compile(r'''(?:['"`]|\burl\(\s*['"]?|\b(?:src|href)\s*=\s*['"])/(?!/)[A-Za-z0-9_.-]+[/.][^'"`)\s]*''')


def check_code(files, problems):
    for path in files:
        if not path.endswith(CODE_EXT):
            continue
        for n, line in enumerate(read(path).split('\n'), 1):
            code = re.sub(r'(^|\s)//.*$', '', line) if path.endswith('.js') else line  # a // comment (not the // of a URL) may name local addresses
            if LOCAL_ADDRESS.search(code):
                problems.append(f'{path}:{n}: a local address or drive path: {line.strip()[:120]}')
            m = ROOT_PATH.search(code)
            if m and 'http' not in code[max(0, m.start() - 12):m.start()]:
                problems.append(f'{path}:{n}: an absolute path (it must be relative to work from any folder): {line.strip()[:120]}')


# ---------------------------------------------------------------------------
# Build
# ---------------------------------------------------------------------------
def game_version():
    for r in rows('data/globals.csv'):
        if r.get('key') == 'GAME_VERSION':
            v = (r.get('value') or '').strip()
            if not re.fullmatch(r'[A-Za-z0-9._-]+', v):
                raise BuildError(f'GAME_VERSION in data/globals.csv is "{v}": use letters, digits, dots and dashes (e.g. 0.1.0)')
            return v
    raise BuildError('no GAME_VERSION row in data/globals.csv')


def release_copy():
    text = read(RELEASE_FILE)
    if text.count(RELEASE_DEV) != 1:
        raise BuildError(f'{RELEASE_FILE} must contain the line "{RELEASE_DEV}" exactly once (the build turns it on in its copy)')
    return text.replace(RELEASE_DEV, RELEASE_ON)


def build():
    version = game_version()
    files = shipped_files()
    problems = []
    refs = check_loaded_files(problems)
    shipped = set(files)
    for path in sorted(refs):
        if path not in shipped and exists_exact(path):
            problems.append(f'{path} is loaded by the game but left out of the build ({refs[path]})')
    check_code(files, problems)
    if 'index.html' not in shipped:
        problems.append('index.html is missing')
    if problems:
        raise BuildError('the build stopped:\n  - ' + '\n  - '.join(problems))
    release = release_copy()
    os.makedirs(DIST, exist_ok=True)
    out = os.path.join(DIST, f'broceliande-itch-{version}.zip')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for path in files:
            if path == RELEASE_FILE:
                z.writestr(path, release)
            else:
                z.write(os.path.join(ROOT, path), path)
    size = os.path.getsize(out)
    print(f'Built {rel(out)}: {len(files)} files, {size / 1024 / 1024:.2f} MB ({size:,} bytes), release mode on.')
    print(f'Checked {len(refs)} files the game loads: all present, with matching case.')
    return out


if __name__ == '__main__':
    try:
        build()
    except BuildError as e:
        print(f'Build failed: {e}')
        sys.exit(1)
