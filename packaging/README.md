# Package Breakline for desktop

Build on macOS with Python 3.10 or later, `lipo` and `codesign`. Run the commands below from the repository root with `public/`, `notices/` and the pinned dependencies already installed in `node_modules/`.

The scripts run offline. Keep the downloaded archives, extracted runtimes and ZIPs outside the repository. Only the game and its runtime files go into the downloads.

## Node.js inputs

Use these four original [Node.js 26.15.0 release files](https://nodejs.org/dist/v26.15.0/). Place the unopened archives in a sibling folder named `node-archives`.

- [node-v26.15.0-darwin-arm64.tar.gz](https://nodejs.org/dist/v26.15.0/node-v26.15.0-darwin-arm64.tar.gz)
- [node-v26.15.0-darwin-x64.tar.gz](https://nodejs.org/dist/v26.15.0/node-v26.15.0-darwin-x64.tar.gz)
- [node-v26.15.0-linux-x64.tar.xz](https://nodejs.org/dist/v26.15.0/node-v26.15.0-linux-x64.tar.xz)
- [node-v26.15.0-win-x64.zip](https://nodejs.org/dist/v26.15.0/node-v26.15.0-win-x64.zip)

The pinned hashes come from [SHASUMS256.txt](https://nodejs.org/dist/v26.15.0/SHASUMS256.txt), whose [detached signature](https://nodejs.org/dist/v26.15.0/SHASUMS256.txt.sig) was checked against the [Node.js release keys](https://github.com/nodejs/release-keys). The preparation script checks the pinned archive sizes and hashes before parsing. It copies only the exact executable and LICENSE members, then verifies the resulting runtime manifest. Matching outputs are left untouched. For a conflicting output, choose a new folder.

## Repeatable build

```sh
python3 -B packaging/prepare-platforms.py --archives ../node-archives --output ../breakline-build/platforms
python3 -B packaging/build-zips.py --source . --platforms ../breakline-build/platforms --output ../breakline-build/dist
python3 -B packaging/check-zips.py --platforms ../breakline-build/platforms --output ../breakline-build/dist
```

The build creates `Breakline-Windows.zip`, `Breakline-Mac.zip`, `Breakline-Linux.zip` and `SHA256SUMS.txt`. To check reproducibility, rebuild with the same snapshot and tools into a second output directory and compare both checksum lists. A warning that the source lacks `--host-room` means that build is only suitable for packaging tests.

Each ZIP contains one Play Breakline launcher and a Game folder. The launcher requests an online room with `online.js --open --host-room`. Player instructions are in `Game/READ ME.txt`. Solo, lobby, Wi-Fi and stop controls are in `Game/Extras`.

## Verification

The builder verifies input hashes and licenses, combines the two signed Mac executables and checks each slice against its original bytes. It then reads every ZIP entry to verify its CRC, SHA-256, path and permissions. The independent checker tests the Mac and Linux scripts with a stand-in runtime, checks Windows batch paths and arguments, verifies both Mac signatures after extraction and runs the native Node version check. It never opens a browser or hosts a game.
