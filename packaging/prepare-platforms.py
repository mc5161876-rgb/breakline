#!/usr/bin/env python3
"""Offline preparation of the four Node.js 26.15.0 runtime inputs for build-zips.py."""
import argparse
import hashlib
import io
from pathlib import Path
import stat
import sys
import tarfile
import tempfile
import zipfile

# Hashes from the previously signature-verified Node v26.15.0 SHASUMS256.txt.
# Order matches the runtime manifest pinned by the ZIP builder.
RELEASE = 'node-v26.15.0-'
ARCHIVES = (
    ('darwin-arm64', '.tar.gz', 58355930, 147336272,
     '6de622de10ad1bd66a25d6d5d9cef09aafc9b9985a79e83dfa0d52f0c93be406'),
    ('darwin-x64', '.tar.gz', 59860348, 150130768,
     '4cb7bb2d4757f21159359588d340a77df31c6055af4948e0891de910474f7f06'),
    ('linux-x64', '.tar.xz', 34798980, 152966624,
     '8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6'),
    ('win-x64', '.zip', 41178511, 99943752,
     '879421a4c4fc4c77a55c8e12ac1e1dadb3c4d4a52292d89d86a853468ba97f53'),
)
MANIFEST = 'runtime-SHA256SUMS.txt'
MANIFEST_SHA256 = '4b822bcc2aadb353f3a858de8d252d46b26f17179fdba5930c0c69745ef0b177'


def verified_bytes(path, size, expected):
    """Check the same bounded bytes that the decompressor will receive."""
    info = path.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size != size:
        raise ValueError(f'Expected a regular {size}-byte archive named {path.name}')
    with path.open('rb') as src:
        data = src.read(size + 1)
    if len(data) != size or hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f'SHA-256 mismatch for {path.name}')
    return io.BytesIO(data)


def write_member(src, size, dest, mode):
    """Use fixed output names, sizes and permissions, ignoring all archive metadata."""
    h = hashlib.sha256()
    remaining = size
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open('xb') as out:
        while remaining:
            data = src.read(min(1024 * 1024, remaining))
            if not data:
                raise ValueError(f'Truncated {dest.name}')
            remaining -= len(data)
            h.update(data)
            out.write(data)
        if src.read(1):
            raise ValueError(f'Oversized {dest.name}')
    dest.chmod(mode)
    return h.hexdigest()


def unpack(archives, root, platform, suffix, size, binary_size, expected):
    prefix = RELEASE + platform
    windows = suffix == '.zip'
    binary = 'node.exe' if windows else 'node'
    # Keys match exact archive member names. Only the constant relative paths
    # in the values can be used as destinations.
    selected = {
        prefix + ('/node.exe' if windows else '/bin/node'):
            (f'{platform}/runtime/{binary}', binary_size, 0o644 if windows else 0o755),
        prefix + '/LICENSE':
            (f'{platform}/notices/Node-LICENSE.txt', 159309 if windows else 156386, 0o644),
    }
    hashes = {}
    with verified_bytes(archives / (prefix + suffix), size, expected) as data:
        if windows:
            with zipfile.ZipFile(data) as archive:
                for name, (rel, length, mode) in selected.items():
                    item = archive.getinfo(name)
                    kind = stat.S_IFMT(item.external_attr >> 16)
                    if item.is_dir() or kind not in (0, stat.S_IFREG) or item.file_size != length:
                        raise ValueError(f'Unexpected ZIP entry {name}')
                    with archive.open(item) as src:
                        hashes[rel] = write_member(src, length, root / rel, mode)
        else:
            with tarfile.open(fileobj=data, mode='r|*') as archive:
                for item in archive:
                    if item.name not in selected:
                        continue
                    rel, length, mode = selected[item.name]
                    if not item.isfile() or item.size != length or item.sparse:
                        raise ValueError(f'Unexpected tar entry {item.name}')
                    with archive.extractfile(item) as src:
                        hashes[rel] = write_member(src, length, root / rel, mode)
                    if len(hashes) == len(selected):
                        break
    if len(hashes) != len(selected):
        raise ValueError(f'Missing runtime or license in {prefix + suffix}')
    print(f'Verified {prefix + suffix}', flush=True)
    return ''.join(f'{hashes[rel]}  {rel}\n' for rel, _, _ in selected.values())


def matches(root, manifest):
    """Accept an existing complete tree without rewriting it or following links."""
    expected = {name: digest for digest, name in
                (line.split(maxsplit=1) for line in manifest.decode('ascii').splitlines())}
    expected[MANIFEST] = MANIFEST_SHA256
    for name, digest in expected.items():
        path = root
        for part in name.split('/'):
            path = path / part
            if path.is_symlink():
                return False
        if not path.is_file():
            return False
        mode = 0o755 if name.endswith('/runtime/node') else 0o644
        if stat.S_IMODE(path.stat().st_mode) != mode:
            return False
        h = hashlib.sha256()
        with path.open('rb') as src:
            for data in iter(lambda: src.read(1024 * 1024), b''):
                h.update(data)
        if h.hexdigest() != digest:
            return False
    return True


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--archives', type=Path, required=True, help='Directory of four official Node archives')
    cli.add_argument('--output', type=Path, required=True, help='Separate runtime input directory for the ZIP builder')
    args = cli.parse_args()
    output = args.output
    if not args.archives.is_dir():
        raise ValueError('Expected an existing directory of Node archives')
    if output.is_symlink() or (output.exists() and not output.is_dir()):
        raise ValueError('Choose a regular directory for the runtime files')
    if output.resolve() == args.archives.resolve():
        raise ValueError('Keep runtime files separate from the input archives')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent, prefix='.prepare-node-') as tmp:
        root = Path(tmp) / 'platforms'
        manifest = ''.join(unpack(args.archives, root, *record) for record in ARCHIVES).encode('ascii')
        if hashlib.sha256(manifest).hexdigest() != MANIFEST_SHA256:
            raise ValueError('Runtime or license hashes differ from the verified release')
        (root / MANIFEST).write_bytes(manifest)
        (root / MANIFEST).chmod(0o644)
        if not matches(root, manifest):
            raise ValueError('Failed to verify the prepared files')
        if output.exists() and any(output.iterdir()):
            if not matches(output, manifest):
                raise ValueError('Output contains different files. Choose a new directory.')
            print('Existing runtime files verified and left unchanged.')
            return
        root.rename(output)
    print('Prepared four verified Node executables, four licenses and ' + MANIFEST)


if __name__ == '__main__':
    try:
        main()
    except (OSError, KeyError, ValueError, tarfile.TarError, zipfile.BadZipFile) as error:
        sys.exit(f'Runtime preparation failed. {error}')
