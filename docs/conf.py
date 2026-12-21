# SPDX-License-Identifier: GPL-3.0-or-later
# Sphinx configuration for the Qucs-S Web documentation (Read the Docs).
#
# docs/ is the source folder: the user manual (docs/user/), the developer
# guide and the project records. Documents kept elsewhere in the repository
# (README.md, CHANGELOG.md, the engines' READMEs, ...) stay where they are and
# are included through small generated pages (docs/_repo/, see REPO_DOCS),
# so each text has a single copy that reads well on GitHub too.
#
# Build locally:
#   python3 -m venv .venv && .venv/bin/pip install -r docs/requirements.txt
#   .venv/bin/sphinx-build -W --keep-going -b html docs build/docs
import os
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parent
ROOT = DOCS.parent

project = 'Qucs-S Web'
author = 'telmomm'
copyright = '2026, the Qucs-S Web contributors'


def _version():
    m = re.search(r'project\(qucs-s-web VERSION (\S+)', (ROOT / 'CMakeLists.txt').read_text())
    return m.group(1) if m else 'dev'


release = version = _version()

extensions = ['myst_parser', 'sphinx_copybutton', 'sphinxcontrib.mermaid']
myst_enable_extensions = ['colon_fence', 'deflist']
myst_heading_anchors = 4
myst_fence_as_directive = ['mermaid']
# README.md and others are written for GitHub, which allows several H1s.
suppress_warnings = ['myst.header']
source_suffix = {'.md': 'markdown'}
root_doc = 'index'
exclude_patterns = [
    '_build', 'Thumbs.db', '.DS_Store',
    'USER_GUIDE.md',          # moved to user/; kept as a pointer for old links
    'adr/0000-template.md',
]

# The Git branch or tag being built (Read the Docs), for links to GitHub.
GIT_REF = os.environ.get('READTHEDOCS_GIT_IDENTIFIER') or 'main'
if os.environ.get('READTHEDOCS_VERSION_TYPE') in ('branch', 'tag') and GIT_REF == 'latest':
    GIT_REF = 'main'
GITHUB = 'https://github.com/telmomm/qucs-s-web'

html_theme = 'furo'
html_title = f'Qucs-S Web {release}'
html_logo = '../assets/logos/qucs-s-web-horizontal.svg'
html_favicon = '../assets/logos/favicon.svg'
html_static_path = []
html_theme_options = {
    'sidebar_hide_name': True,   # the logo carries the name
    'source_repository': f'{GITHUB}/',
    'source_branch': GIT_REF,
    'source_directory': 'docs/',
}

# --- Documents outside docs/ -------------------------------------------------
# Repository path -> page name under docs/_repo/.
REPO_DOCS = {
    'README.md': 'readme',
    'CHANGELOG.md': 'changelog',
    'ROADMAP.md': 'roadmap',
    'CONTRIBUTING.md': 'contributing',
    'SECURITY.md': 'security-policy',
    'THIRD_PARTY_NOTICES.md': 'third-party-notices',
    'adapters/README.md': 'adapters',
    'adapters/filesystem/README.md': 'adapters-filesystem',
    'adapters/simulation/README.md': 'adapters-simulation',
    'adapters/tools/README.md': 'adapters-tools',
    'patches/README.md': 'patches',
    'docker/README.md': 'docker',
    'emscripten/qt-config.md': 'qt-config',
    'cmake/toolchain/README.md': 'cmake-toolchain',
    'web/shell/README.md': 'web-shell',
    'ngspice-wasm/README.md': 'ngspice-wasm',
    'ngspice-wasm/docs/API.md': 'ngspice-wasm-api',
    'ngspice-wasm/docs/BUILDING.md': 'ngspice-wasm-building',
    'ngspice-wasm/docs/LIMITATIONS.md': 'ngspice-wasm-limitations',
    'ngspice-wasm/docs/UPSTREAM.md': 'ngspice-wasm-upstream',
    'qucsator-wasm/README.md': 'qucsator-wasm',
    'xyce-wasm/README.md': 'xyce-wasm',
    'octave-wasm/README.md': 'octave-wasm',
    'tests/README.md': 'tests',
    'tests/smoke/README.md': 'tests-smoke',
    'tests/simulation/README.md': 'tests-simulation',
    'tests/build/README.md': 'tests-build',
    'tests/projects/README.md': 'tests-projects',
}


def _write_repo_pages():
    out = DOCS / '_repo'
    out.mkdir(exist_ok=True)
    for path, name in REPO_DOCS.items():
        page = out / f'{name}.md'
        text = f'```{{include}} ../../{path}\n```\n'
        if not page.exists() or page.read_text() != text:
            page.write_text(text)


_write_repo_pages()

# --- Links ---------------------------------------------------------------------
# Documents link to each other and to source files with relative paths that
# work on GitHub. Here, links to an included document go to its page, links
# to anything else outside docs/ go to GitHub at the version being built.

_LINK = re.compile(r'(!?)\[([^\]\n]*)\]\(([^)\s]+)((?:\s+"[^"]*")?)\)')
_HTML_ATTR = re.compile(r'\b(src|href)="([^"]+)"')
_FENCE = re.compile(r'^\s*(```|~~~)')
# Documents that are not pages of the site, though they live in docs/.
NOT_PAGES = {'USER_GUIDE.md', 'adr/0000-template.md'}


def _target(target, file_dir, page_dir, kind):
    """The new target of a relative link, or None to leave it.

    kind: 'link' or 'image' (Markdown), 'html-link' or 'html-image'.
    """
    if re.match(r'^[a-z][a-z0-9+.-]*:', target, re.I) or target.startswith(('#', '/', '<')):
        return None
    path, _, frag = target.partition('#')
    if not path:
        return None
    resolved = (file_dir / path).resolve()
    try:
        rel_root = resolved.relative_to(ROOT).as_posix()
    except ValueError:
        return None
    anchor = f'#{frag}' if frag else ''
    if resolved.is_dir() and (resolved / 'README.md').exists():
        readme = (resolved / 'README.md').relative_to(ROOT).as_posix()
        if readme in REPO_DOCS or resolved.is_relative_to(DOCS):
            resolved, rel_root = resolved / 'README.md', readme
    in_docs = resolved.is_relative_to(DOCS)
    page = None
    if rel_root in REPO_DOCS:
        page = f'_repo/{REPO_DOCS[rel_root]}'
    elif in_docs and resolved.suffix == '.md' and resolved.relative_to(DOCS).as_posix() not in NOT_PAGES:
        page = resolved.relative_to(DOCS).with_suffix('').as_posix()
    if page and kind == 'link':
        # Absolute from docs/: MyST resolves it the same way in a page and
        # in a document it includes.
        return f'/{page}.md{anchor}'
    if page and kind == 'html-link':
        return Path(os.path.relpath(DOCS / f'{page}.html', page_dir)).as_posix() + anchor
    if kind == 'image' and in_docs:
        return Path(os.path.relpath(resolved, page_dir)).as_posix()
    if kind in ('image', 'html-image'):
        # Raw HTML is not processed by Sphinx: its images are not copied.
        return f'https://raw.githubusercontent.com/telmomm/qucs-s-web/{GIT_REF}/{rel_root}'
    tree = 'tree' if resolved.is_dir() else 'blob'
    return f'{GITHUB}/{tree}/{GIT_REF}/{rel_root}{anchor}'


def _rewrite(text, file_abs, page_abs, title=None):
    """Rewrites the links of text, written in file_abs and shown on page_abs.

    With title, a document with several top-level headings (as README.md)
    gets that title and its headings one level down.
    """
    file_dir, page_dir = file_abs.parent, page_abs.parent

    def md(m):
        image, label, target, ttl = m.groups()
        new = _target(target, file_dir, page_dir, 'image' if image else 'link')
        return m.group(0) if new is None else f'{image}[{label}]({new}{ttl})'

    def html(m):
        attr, target = m.groups()
        new = _target(target, file_dir, page_dir, 'html-image' if attr == 'src' else 'html-link')
        return m.group(0) if new is None else f'{attr}="{new}"'

    lines, fenced = [], False
    for line in text.split('\n'):
        if _FENCE.match(line):
            fenced = not fenced
        elif not fenced:
            line = _HTML_ATTR.sub(html, _LINK.sub(md, line))
            if title and line.startswith('#'):
                line = '#' + line
        lines.append(line)
    if title:
        lines.insert(0, f'# {title}\n')
    return '\n'.join(lines)


# Titles for included documents with several top-level headings.
REPO_TITLES = {'README.md': 'About Qucs-S Web'}


def _source_read(app, docname, source):
    if docname.startswith('_repo/'):
        return
    page = Path(app.env.doc2path(docname))
    source[0] = _rewrite(source[0], page, page)


def _include_read(app, relative_path, parent_docname, content):
    included = (Path(app.srcdir) / relative_path).resolve()
    page = Path(app.env.doc2path(parent_docname))
    title = REPO_TITLES.get(included.relative_to(ROOT).as_posix())
    content[0] = _rewrite(content[0], included, page, title)


def _page_context(app, pagename, templatename, context, doctree):
    # A page under _repo/ shows a document kept elsewhere: its "view" and
    # "edit" buttons go to that document.
    if pagename.startswith('_repo/'):
        name = pagename.removeprefix('_repo/')
        path = next(p for p, n in REPO_DOCS.items() if n == name)
        context['theme_source_view_link'] = f'{GITHUB}/blob/{GIT_REF}/{path}?plain=true'
        context['theme_source_edit_link'] = f'{GITHUB}/edit/{GIT_REF}/{path}'


def setup(app):
    app.connect('source-read', _source_read)
    app.connect('include-read', _include_read)
    app.connect('html-page-context', _page_context, priority=900)
    return {'parallel_read_safe': True}
