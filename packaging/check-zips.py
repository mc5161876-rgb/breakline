#!/usr/bin/env python3
"""Offline artifact QA. Test launchers with a fake node executable and never open a browser."""
import argparse
import hashlib
import ntpath
from pathlib import Path
import platform
import re
import shlex
import shutil
import stat
import subprocess
import tempfile
import zipfile


HERE = Path(__file__).resolve().parent
COMMANDS = {
    'Play Breakline': ['online.js', '--open', '--host-room'],
    'Game/Extras/Open Lobby': ['online.js', '--open'],
    'Game/Extras/Stop Online': ['online.js', '--stop'],
    'Game/Extras/Play on Wi-Fi': ['server.js', '--lan', '--open'],
    'Game/Extras/Play Solo': ['server.js', '--open'],
}
KINDS = {
    'Mac': ('.command', 'darwin-arm64'),
    'Mac-Apple': ('.command', 'darwin-arm64'),
    'Mac-Intel': ('.command', 'darwin-x64'),
    'Linux': ('.sh', 'linux-x64'),
    'Windows': ('.cmd', 'win-x64'),
}


def check(condition, message):
    if not condition:
        raise ValueError(message)


def checksum(stream):
    h = hashlib.sha256()
    for b in iter(lambda: stream.read(1024 * 1024), b''):
        h.update(b)
    return h.hexdigest()


def run(*args, **kwargs):
    result = subprocess.run(args, capture_output=True, text=True, check=True, timeout=60, **kwargs)
    return result.stdout + result.stderr


def test_windows(src, name, args):
    """Check the batch wrapper's literal call and expand its Windows path in memory."""
    check(b'\n' not in src.replace(b'\r\n', b''), 'Invalid Windows line endings')
    text = src.decode('ascii')
    root = r'C:\Breakline test & friends!\game package'
    path = ntpath.dirname(ntpath.join(root, name.replace('/', '\\'))) + '\\'
    match = re.findall(r'^pushd "([^"]+)"', text, re.M)
    check(len(match) == 1, 'Expected one quoted pushd command')
    cwd = ntpath.normpath(match[0].replace('%~dp0', path))
    check(cwd == ntpath.join(root, 'Game'), 'Wrong batch working directory')
    calls = [l for l in text.splitlines() if l.startswith('"runtime\\node.exe"')]
    check(len(calls) == 1, 'Expected a single Node invocation')
    exe, *arguments = shlex.split(calls[0], posix=False)
    check(ntpath.join(cwd, exe.strip('"')) == ntpath.join(root, r'Game\runtime\node.exe'), 'Bad runtime path')
    check(arguments == args, 'Wrong batch launcher arguments')
    check('DisableDelayedExpansion' in text and 'pause' in text, 'Batch error handling missing')


def test_shell(root, src, name, args, mode):
    script = root / name
    script.parent.mkdir(parents=True, exist_ok=True)
    script.write_bytes(src)
    script.chmod(mode)
    run('/bin/sh', '-n', script)
    env = {'HOME': str(root), 'TMPDIR': str(root), 'PATH': '/bin:/usr/bin'}
    observed = run(script, cwd=HERE, env=env).splitlines()
    check(Path(observed[0]).resolve() == (root / 'Game').resolve(), 'Wrong shell working directory')
    check(observed[1:] == args, f'Wrong arguments for {name}')


def check_mac(archive, hashes, scratch, target):
    node = scratch / 'extracted-node'
    with archive.open('Game/runtime/node') as packed, node.open('wb') as out:
        shutil.copyfileobj(packed, out)
    node.chmod(0o755)
    archs = run('/usr/bin/lipo', '-archs', node).split()
    expected = {'Mac': {'arm64', 'x86_64'}, 'Mac-Apple': {'arm64'}, 'Mac-Intel': {'x86_64'}}
    check(set(archs) == expected[target], f'Wrong Mac architectures for {target}: {archs}')
    run('/usr/bin/codesign', '--verify', '--strict', '--all-architectures', node)
    for arch in archs:
        key = {'arm64': 'darwin-arm64', 'x86_64': 'darwin-x64'}[arch]
        thin = node
        if target == 'Mac':
            thin = scratch / f'node-{arch}'
            run('/usr/bin/lipo', '-thin', arch, node, '-output', thin)
        with thin.open('rb') as f:
            check(checksum(f) == hashes[key + '/runtime/node'], f'Wrong {arch} slice')
        info = run('/usr/bin/codesign', '--display', '--verbose=2', thin)
        check('TeamIdentifier=HX7739G8FX' in info.splitlines(), 'Unexpected Mac signer')
    print(target, 'verified signed runtime for', ', '.join(archs))
    if platform.machine() not in archs:
        print(target, 'version check skipped on this architecture')
        return
    env = {'HOME': str(scratch), 'TMPDIR': str(scratch), 'PATH': '/usr/bin:/bin'}
    version = run(node, '--version', cwd=scratch, env=env).strip()
    check(version == 'v26.15.0', 'Incorrect Node version')
    print(target, 'native version', version)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=HERE / 'dist')
    parser.add_argument('--platforms', type=Path, default=HERE.parent / 'platforms')
    args = parser.parse_args()
    manifest = (args.platforms / 'runtime-SHA256SUMS.txt').read_bytes()
    check(hashlib.sha256(manifest).hexdigest() == '4b822bcc2aadb353f3a858de8d252d46b26f17179fdba5930c0c69745ef0b177',
          'Unrecognized manifest')
    hashes = {n: h for h, n in (r.split(maxsplit=1) for r in manifest.decode().splitlines())}
    sums = (args.output / 'SHA256SUMS.txt').read_text(encoding='ascii')
    archives = {n: h for h, n in (r.split(maxsplit=1) for r in sums.splitlines())}
    check(set(archives) == {f'Breakline-{target}.zip' for target in KINDS}, 'Wrong set of downloads')
    for target, (extension, key) in KINDS.items():
        path = args.output / f'Breakline-{target}.zip'
        with path.open('rb') as raw:
            check(checksum(raw) == archives[path.name], 'ZIP hash mismatch')
        with zipfile.ZipFile(path) as archive, tempfile.TemporaryDirectory(dir=HERE) as tmp:
            scratch = Path(tmp)
            mock = scratch / 'Mock game & friends!'
            runtime = mock / 'Game/runtime/node'
            runtime.parent.mkdir(parents=True)
            runtime.write_text('#!/bin/sh\npwd -P\nprintf "%s\\n" "$@"\n', encoding='ascii')
            runtime.chmod(0o755)
            names = set(archive.namelist())
            check({n.split('/')[0] for n in names} == {'Play Breakline' + extension, 'Game'}, 'Unexpected root entry')
            check(len({n.casefold() for n in names}) == len(archive.infolist()), 'Duplicate ZIP name')
            check(archive.testzip() is None, 'CRC mismatch')
            for item in archive.infolist():
                name = item.filename
                check(all(p and not p.startswith('.') for p in name.split('/')), f'Bad path {name}')
                check('\\' not in name and ':' not in name, 'Unsafe path')
                check(stat.S_ISREG(item.external_attr >> 16), f'Non-regular member {name}')
                check(item.compress_type == zipfile.ZIP_DEFLATED, 'Unexpected compression mode')
                check(not item.extra and not item.comment, 'Unexpected metadata')
                check(not re.search(r'/(review|listen|test|logs?|debug|playwright|fixtures?)(?:[/._-]|$)', name, re.I),
                      f'Unwanted file {name}')
            check('Game/READ ME.txt' in names and 'Game/notices/THIRD-PARTY-NOTICES.md' in names, 'Missing instructions')
            for f in ('three-MIT.txt', 'ws-MIT.txt', 'Barlow-Condensed-OFL.txt', 'CC0-1.0.txt', 'earcut-ISC.txt'):
                check(len(archive.read('Game/notices/' + f)) > 500, 'Missing or empty notice')
            notice = 'notices/Node-LICENSE.txt'
            check(hashlib.sha256(archive.read('Game/' + notice)).hexdigest() == hashes[key + '/' + notice], 'Node license mismatch')
            for asset in ('kit-shading.bin', 'actor-detail.bin'):
                check(archive.getinfo('Game/public/' + asset).file_size > 0, f'Empty {asset}')
            if extension == '.command':
                check_mac(archive, hashes, scratch, target)
            else:
                node = 'runtime/node.exe' if target == 'Windows' else 'runtime/node'
                with archive.open('Game/' + node) as packed:
                    check(checksum(packed) == hashes[key + '/' + node], 'Runtime mismatch')
            for stem, argv in COMMANDS.items():
                name = stem + extension
                src = archive.read(name)
                if target == 'Windows':
                    test_windows(src, name, argv)
                else:
                    check(archive.getinfo('Game/runtime/node').external_attr >> 16 & 0o111, 'Node not executable')
                    mode = archive.getinfo(name).external_attr >> 16 & 0o777
                    test_shell(mock, src, name, argv, mode)
            check({n for n in names if n.endswith(extension)} == {n + extension for n in COMMANDS}, 'Unexpected launchers')
            print(target, len(names), 'members checked.', len(COMMANDS), 'launcher argument sets OK.')


if __name__ == '__main__':
    main()
