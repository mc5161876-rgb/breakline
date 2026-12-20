#!/usr/bin/env python3
"""Package five deterministic desktop downloads on a Mac. No installs or network I/O."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import stat
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import BadZipFile, ZIP_DEFLATED, ZipFile, ZipInfo

HERE = Path(__file__).resolve().parent
# Pin the complete release-verification record, including the Windows CRLF license.
MANIFEST_SHA256 = '4b822bcc2aadb353f3a858de8d252d46b26f17179fdba5930c0c69745ef0b177'
TARGETS = {
    'Windows': ('.cmd', 'win-x64'),
    'Mac': ('.command', 'darwin-arm64'),
    'Mac-Apple': ('.command', 'darwin-arm64'),
    'Mac-Intel': ('.command', 'darwin-x64'),
    'Linux': ('.sh', 'linux-x64'),
}
SLICES = {'arm64': 'darwin-arm64', 'x86_64': 'darwin-x64'}
LAUNCHERS = {
    'Play Breakline': 'online.js --open --host-room',
    'Game/Extras/Stop Online': 'online.js --stop',
    'Game/Extras/Play Solo': 'server.js --open',
    'Game/Extras/Play on Wi-Fi': 'server.js --lan --open',
    'Game/Extras/Open Lobby': 'online.js --open',
}
# These are the distributions whose licenses accompany the game.
VERSIONS = {'ws': '8.23.2', 'three': '0.187.0', '@fontsource/barlow-condensed': '5.3.1'}
THREE = (
    'build/three.module.js', 'build/three.core.js',
    'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/environments/RoomEnvironment.js',
    'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/utils/SkeletonUtils.js',
)
WS = ('index.js', 'wrapper.mjs') + tuple('lib/' + name + '.js' for name in (
    'buffer-util', 'constants', 'event-target', 'extension', 'limiter', 'permessage-deflate',
    'receiver', 'sender', 'stream', 'subprotocol', 'validation', 'websocket-server', 'websocket',
))
FONTS = tuple('files/barlow-condensed-latin-' + weight + '.woff2'
              for weight in ('700-normal', '800-italic'))
# The source tree may also contain developer tools and experiments.
ENTRY_POINTS = ('server.js', 'online.js', 'desktop.js', 'tunnel-client.js')
ROOT_JS = re.compile(r'[A-Za-z0-9_-]+\.js')
LOCAL_IMPORT = re.compile(r"""(?:\bfrom\s+|\bimport\s*(?:\(\s*)?)['"](\./[^'"]+\.js)['"]""")
PUBLIC = re.compile(r'(?:index\.html|[a-z0-9_-]+\.(?:js|css|png|glb)|lobby-[a-z]+\.(?:jpg|webp)|pick-finish-[a-z]+\.webp|'
                    r'ridge-(?:grass|trail|granite)\.jpg|(?:wardrobe|glove)-portraits\.jpg|(?:footsteps|blade-passes|reload-foley|skin-foley)\.wav|'
                    r'(?:kit-shading|actor-detail)\.bin|'
                    r'ambience-(?:highline|mercato|spillway)\.m4a)')
EXCLUDE = re.compile(r'^(?:listen|review|test|fixture|debug|bench|sample|qa)(?:[._-]|$)', re.I)
NOTICE = re.compile(r'[A-Za-z0-9][A-Za-z0-9 ._+-]*\.(?:txt|md)', re.I)
STAMP = (1980, 1, 1, 0, 0, 0)


def file_at(root, name):
    """Read only regular files within the selected tree. No links in the path."""
    path = root
    for part in name.split('/'):
        if not part or part in ('.', '..') or '\\' in part or ':' in part:
            raise ValueError(f'Invalid package path {name!r}')
        path = path / part
        if path.is_symlink():
            raise ValueError(f'Refusing symbolic link {path}')
    if not path.is_file():
        raise FileNotFoundError(f'Missing game file {path}')
    return path


def source_files(source):
    files = {'package.json': file_at(source, 'package.json')}
    package = json.loads(files['package.json'].read_text(encoding='utf-8'))
    if package.get('name') != 'breakline' or package.get('type') != 'module':
        raise ValueError('Expected Breakline ES module package.json')
    pending = list(ENTRY_POINTS)
    while pending:
        name = pending.pop()
        if name in files:
            continue
        if not ROOT_JS.fullmatch(name) or EXCLUDE.match(name):
            raise ValueError(f'Unexpected runtime import {name!r}')
        script = files[name] = file_at(source, name)
        for spec in LOCAL_IMPORT.findall(script.read_text(encoding='utf-8')):
            if not spec.startswith('./public/'):
                pending.append(spec[2:])

    if (source / 'public').is_symlink():
        raise ValueError('Expected a regular public directory')
    for item in (source / 'public').iterdir():
        if PUBLIC.fullmatch(item.name) and not EXCLUDE.match(item.name):
            key = 'public/' + item.name
            files[key] = file_at(source, key)
    for key in ('public/index.html', 'public/client.js', 'public/build.js', 'public/footsteps.wav',
                'public/blade-passes.wav', 'public/reload-foley.wav', 'public/skin-foley.wav', 'public/wardrobe-portraits.jpg', 'public/glove-portraits.jpg',
                'public/kit-shading.bin', 'public/actor-detail.bin'):
        if key not in files:
            raise ValueError(f'Missing {key}')

    notices = source / 'notices'
    if notices.is_symlink() or not notices.is_dir():
        raise ValueError(f'Expected a regular notices directory at {notices}')
    for item in notices.iterdir():
        if NOTICE.fullmatch(item.name) and item.name.lower() != 'node-license.txt':
            key = 'notices/' + item.name
            files[key] = file_at(source, key)
    index = files.get('notices/THIRD-PARTY-NOTICES.md')
    if not index:
        raise ValueError('Missing third-party notices')
    for link in re.findall(r'\]\(([^)]+\.txt)\)', index.read_text(encoding='utf-8')):
        if '://' not in link and ('notices/' + link) not in files:
            raise ValueError(f'Missing license {link}')

    for package, names, notice in [
        ('three', THREE, 'three-MIT.txt'),
        ('ws', WS, 'ws-MIT.txt'),
        ('@fontsource/barlow-condensed', FONTS, 'Barlow-Condensed-OFL.txt'),
    ]:
        base = 'node_modules/' + package + '/'
        meta = json.loads(file_at(source, base + 'package.json').read_text(encoding='utf-8'))
        if meta.get('name') != package or meta.get('version') != VERSIONS[package]:
            raise ValueError(f'Check installed {package} version and licenses')
        for name in ('package.json', 'LICENSE', *names):
            files[base + name] = file_at(source, base + name)
        if files[base + 'LICENSE'].read_bytes() != files['notices/' + notice].read_bytes():
            raise ValueError(f'Bundled license does not match {package}')
    for spec in re.findall(r"""['"](node_modules/[^'"]+\.js)['"]""",
                           files['server.js'].read_text(encoding='utf-8')):
        if spec not in files:
            raise ValueError(f'Server requests an unpackaged module {spec}')
    if '--host-room' not in files['online.js'].read_text(encoding='utf-8'):
        print('Preview only. The source does not yet handle --host-room.', file=sys.stderr)
    # Freeze one source snapshot for all targets.
    return {'Game/' + name: (path.read_bytes(), 0o644) for name, path in sorted(files.items())}


def launcher(suffix, command, primary):
    folder = 'Game' if primary else '..'
    if suffix == '.cmd':
        script = f'''@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
set "WS_NO_BUFFER_UTIL=1"
set "WS_NO_UTF_8_VALIDATE=1"
pushd "%~dp0{folder}" || goto missing
if not exist "runtime\\node.exe" goto missingGame
"runtime\\node.exe" {command}
set "result=%ERRORLEVEL%"
popd
if "%result%"=="0" exit /b 0
echo.
echo Breakline exited with code %result%. Check the message above.
pause
exit /b %result%
:missingGame
popd
:missing
echo Extract the whole ZIP and keep Play Breakline beside the Game folder.
pause
exit /b 1
'''
        return script.replace('\n', '\r\n').encode('ascii')
    return f'''#!/bin/sh
unset NODE_OPTIONS NODE_PATH CDPATH
export WS_NO_BUFFER_UTIL=1 WS_NO_UTF_8_VALIDATE=1
fail() {{
  printf '%s\\n' "$1" >&2
  if [ -t 0 ]; then
    printf 'Press Return to close. ' >&2
    read -r answer
  fi
  exit "$2"
}}
cd "$(dirname "$0")/{folder}" || fail "Extract the whole ZIP and keep Play Breakline beside the Game folder." 1
[ -x ./runtime/node ] || fail "Cannot run the bundled game. Extract the entire ZIP with executable permissions preserved." 1
./runtime/node {command}
result=$?
[ "$result" -eq 0 ] || fail "Breakline exited with code $result. Check the message above." "$result"
'''.encode('ascii')


def readme(suffix):
    launch = {
        '.cmd': 'Use Extract All, then double-click Play Breakline.cmd.',
        '.command': 'Unzip the download, then double-click Play Breakline.command.',
        '.sh': 'Unzip the download. In the extracted folder, run sh "Play Breakline.sh".',
    }[suffix]
    text = f"""BREAKLINE

{launch}
Keep Play Breakline beside the Game folder.

1. Your online room opens automatically in your default browser.
   The first launch downloads and verifies a Cloudflare helper.
   A temporary link can take a few minutes to work.
2. Choose Change mode, Team size and Arena. Use Invite friends, then
   Copy link and share it
   privately. Friends join in a desktop browser, alternating teams.
3. All players choose Ready up. Keep this computer awake and the
   terminal open while you play.

Tab closed? Keep the launcher running. Reopen the invite in the same
browser profile within 60 seconds. The host can reopen Play Breakline.
All players choose Ready up. Your match score stays intact.

Before you ready up, try Locker. Pick a character, choose a finish for
each gun and equip one blade per slot. For the chained pair, choose
Blades > Undertow, save it and press 6 in the warmup. I inspects it.
Each left click swings one blade. The next click uses the other hand.
Locker > Emotes > Edit wheel lets you pin a move to a slot. Hold G in
play and press 1-8. Bots are off unless you add one or turn on fill.

Play
  WASD to move, Shift to walk, Space to jump. Face a ladder and hold
  forward to climb. Look down to pass underneath or back up to descend.
  B for Loadout, then 1 to 7 and Enter. During the round, press 1 for
  your primary, 2 for the Glock or 3 and 6 for your chosen blades.
  V for quick melee. Aim at a window to clear boards or shatter glass.
  N for the emote menu. G to perform the equipped move or stop it.

For grenades, the host enables Grenades before the match. Press 4 or 5
during play to equip one. Aim and left-click to throw, or Q to cancel.

Press Ctrl+C in the hosting terminal or run Stop Online{suffix} in
Game/Extras to end hosting and close every room in this session.

For desktop Chrome, copy the address in the terminal if another browser
opens. Game/Extras also has Play Solo, Play on Wi-Fi for a trusted local
network, and Open Lobby for separate rooms on one temporary connection.

See Game/notices for credits and licenses.
"""
    return (text.replace('\n', '\r\n') if suffix == '.cmd' else text).encode('ascii')


def digest(stream):
    h = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b''):
        h.update(chunk)
    return h.hexdigest()


def file_hash(path):
    with path.open('rb') as stream:
        return digest(stream)


def checked_runtimes(platforms):
    manifest = file_at(platforms, 'runtime-SHA256SUMS.txt')
    if file_hash(manifest) != MANIFEST_SHA256:
        raise ValueError('Node verification manifest has changed. Check the runtime release.')
    hashes = {name: h for h, name in
              (r.split(maxsplit=1) for r in manifest.read_text(encoding='ascii').splitlines())}
    for name, expected in hashes.items():
        if file_hash(file_at(platforms, name)) != expected:
            raise ValueError(f'Runtime checksum failed for {name}')
    if hashes['darwin-arm64/notices/Node-LICENSE.txt'] != hashes['darwin-x64/notices/Node-LICENSE.txt']:
        raise ValueError('Mac licenses differ')
    return hashes


def run(*args):
    result = subprocess.run(args, capture_output=True, text=True)
    if result.returncode:
        raise ValueError(f'{args[0]} failed. {result.stderr.strip() or result.stdout.strip()}')
    return result.stdout + result.stderr


def universal_node(platforms, hashes, work):
    # lipo copies the original signed Mach-O slices. Do not sign or edit them.
    node = work / 'node'
    inputs = [platforms / name / 'runtime/node' for name in SLICES.values()]
    run('/usr/bin/lipo', '-create', *inputs, '-output', node)
    if set(run('/usr/bin/lipo', '-archs', node).split()) != set(SLICES):
        raise ValueError('Expected both arm64 and x86_64')
    run('/usr/bin/codesign', '--verify', '--strict', '--all-architectures', node)
    for arch, name in SLICES.items():
        signature = run('/usr/bin/codesign', '--display', '--verbose=2', '--architecture', arch, node)
        if 'TeamIdentifier=HX7739G8FX' not in signature.splitlines():
            raise ValueError(f'Unexpected signer for {arch}')
        thin = work / ('node.' + arch)
        run('/usr/bin/lipo', '-thin', arch, node, '-output', thin)
        if file_hash(thin) != hashes[name + '/runtime/node']:
            raise ValueError(f'Mac slice differs from its signed original for {arch}')
        thin.unlink()
    print('Verified both signed Node.js Foundation slices and their original hashes.', flush=True)
    return node


def safe_name(name):
    if not re.fullmatch(r'[A-Za-z0-9@_ ./+-]+', name):
        return False
    return all(part and not part.startswith('.') and not part.endswith((' ', '.'))
               for part in name.split('/'))


def write_zip(destination, members):
    expected = {}
    with ZipFile(destination, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for name, (data, mode) in sorted(members.items()):
            if not safe_name(name):
                raise ValueError(f'Unsafe member {name!r}')
            meta = ZipInfo(name, STAMP)
            meta.create_system = 3
            meta.external_attr = (stat.S_IFREG | mode) << 16
            meta.compress_type = ZIP_DEFLATED
            if isinstance(data, Path):
                # Stream the large binary. Only its bytes enter the ZIP.
                h = hashlib.sha256()
                with data.open('rb') as src, archive.open(meta, 'w') as dest:
                    for chunk in iter(lambda: src.read(1024 * 1024), b''):
                        h.update(chunk)
                        dest.write(chunk)
                expected[name] = h.hexdigest()
            else:
                archive.writestr(meta, data, compresslevel=6)
                expected[name] = hashlib.sha256(data).hexdigest()
    return expected


def verify_zip(path, suffix, members, digests):
    with ZipFile(path) as archive:
        names = archive.namelist()
        if names != sorted(members) or len({n.casefold() for n in names}) != len(names):
            raise ValueError('ZIP file list differs from the selected files')
        if {n.split('/')[0] for n in names} != {'Game', 'Play Breakline' + suffix}:
            raise ValueError('Unexpected item at archive root')
        for info in archive.infolist():
            name = info.filename
            mode = info.external_attr >> 16
            if (not safe_name(name) or mode != (stat.S_IFREG | members[name][1])
                    or info.compress_type != ZIP_DEFLATED or info.date_time != STAMP
                    or info.extra or info.comment):
                raise ValueError(f'Bad path, mode or metadata for {name}')
            # Reading each member to EOF checks its ZIP CRC as well as SHA-256.
            with archive.open(info) as member:
                if digest(member) != digests[name]:
                    raise ValueError(f'Packaged bytes differ for {name}')


def bundle(target, source, platforms, hashes, work):
    suffix, platform = TARGETS[target]
    members = source.copy()
    members['Game/READ ME.txt'] = (readme(suffix), 0o644)
    for name, command in LAUNCHERS.items():
        body = launcher(suffix, command, name == 'Play Breakline')
        members[name + suffix] = (body, 0o644 if suffix == '.cmd' else 0o755)
    node = 'runtime/node.exe' if target == 'Windows' else 'runtime/node'
    notice = 'notices/Node-LICENSE.txt'
    if target == 'Mac':
        binary = universal_node(platforms, hashes, work)
        runtime_hash = file_hash(binary)
    else:
        binary = file_at(platforms, platform + '/' + node)
        runtime_hash = hashes[platform + '/' + node]
    members['Game/' + node] = (binary, 0o644 if target == 'Windows' else 0o755)
    members['Game/' + notice] = (file_at(platforms, platform + '/' + notice), 0o644)
    dest = work / f'Breakline-{target}.zip'
    digests = write_zip(dest, members)
    if (digests['Game/' + node] != runtime_hash or
            digests['Game/' + notice] != hashes[platform + '/' + notice]):
        raise ValueError(f'Runtime changed during packaging for {target}')
    verify_zip(dest, suffix, members, digests)
    print(f'{dest.name}  {len(members)} verified files  {dest.stat().st_size:,} bytes', flush=True)
    return dest


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--source', type=Path, default=HERE.parent / 'publish',
                     help='Game source with node_modules and notices')
    cli.add_argument('--platforms', type=Path, default=HERE.parent / 'platforms',
                     help='Directory of verified per-platform Node files and runtime-SHA256SUMS.txt')
    cli.add_argument('--output', type=Path, default=HERE / 'dist',
                     help='Output directory for the five ZIPs and SHA256SUMS.txt')
    args = cli.parse_args()
    source = args.source.expanduser().resolve(strict=True)
    platforms = args.platforms.expanduser().resolve(strict=True)
    out = args.output.expanduser().resolve()
    if any(root == out or root in out.parents for root in (source, platforms)):
        raise ValueError('Use an output directory outside both input trees')
    common = source_files(source)
    hashes = checked_runtimes(platforms)
    out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out, prefix='.packaging-') as temp:
        work = Path(temp)
        archives = [bundle(target, common, platforms, hashes, work) for target in TARGETS]
        checksum = work / 'SHA256SUMS.txt'
        checksum.write_bytes(''.join(f'{file_hash(f)}  {f.name}\n' for f in archives).encode('ascii'))
        for item in [*archives, checksum]:
            dest = out / item.name
            if dest.is_symlink() or (dest.exists() and not dest.is_file()):
                raise ValueError(f'Cannot replace {dest}')
        for item in [*archives, checksum]:
            item.chmod(0o644)
            item.replace(out / item.name)
    print(f'Built and verified all five packages in {out}')


if __name__ == '__main__':
    try:
        main()
    except (BadZipFile, OSError, KeyError, ValueError) as error:
        sys.exit(f'Breakline packaging failed. {error}')
