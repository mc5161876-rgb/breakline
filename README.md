# Breakline

A first-to-five browser duel for two friends. Warm up solo, take on God Bot, or start a room and send the invite. Only the host needs the download.

## Get the game

[Download the latest release](https://github.com/mc5161876-rgb/breakline/releases/latest) or choose a build below. Extract the entire ZIP, then open the **Breakline** folder. The game includes Node.js. Use desktop Chrome with WebGL 2.

| Computer | Playable download |
| --- | --- |
| Windows, 64-bit Intel or AMD | [Windows x64](https://github.com/mc5161876-rgb/breakline/releases/latest/download/Breakline-Windows-x64.zip) |
| Mac, Apple silicon | [Mac Apple Silicon](https://github.com/mc5161876-rgb/breakline/releases/latest/download/Breakline-Mac-Apple-Silicon.zip) |
| Mac, Intel | [Mac Intel](https://github.com/mc5161876-rgb/breakline/releases/latest/download/Breakline-Mac-Intel.zip) |
| Linux, 64-bit Intel or AMD | [Linux x64](https://github.com/mc5161876-rgb/breakline/releases/latest/download/Breakline-Linux-x64.zip) |

The Mac builds require macOS 13.5 or later. Windows launchers end in `.cmd`, Mac launchers in `.command` and Linux launchers in `.sh`. On Linux, run a launcher from the extracted folder using `sh "Play Online.sh"` or `sh "Play Breakline.sh"`.

## Play with a friend

1. One of you opens **Play Online**. Leave the terminal open and the computer awake. The first launch downloads a verified Cloudflare helper. A fresh internet address can take several minutes to work.
2. Choose an arena and select **Create room → Copy link**. Send that room link privately to your opponent. They can open it directly in a desktop browser.
3. Both players select **Ready up**. Pick your loadout before the countdown ends. First to five wins. Both players can vote for a rematch.
4. Use **Stop Online** or press **Ctrl+C** in the host terminal to close the lobby. All rooms in that session close together.

**Want friends to start their own matches?** Use **Copy lobby link** on the online home screen. Friends with this link can start separate rooms while the host is connected. With their own download, they can host a new lobby whenever they want.

**On the same trusted Wi-Fi**, use **Play on Wi-Fi** instead. It uses a local network address over plain HTTP. A link starting with `127.0.0.1` only works on the host computer.

## Play solo

Open **Play Breakline**. Choose **Practice solo** for a stationary or moving dummy, or **God Bot** for one life against a fast opponent. In the challenge, beat the bot and survive within 45 seconds. You can watch the final four seconds from either player's perspective.

| Spillway | Mercato | Highline |
| --- | --- | --- |
| ![Spillway waterworks](public/arena-spillway.png) | ![Mercato market](public/arena-mercato.png) | ![Highline rail yard](public/arena-highline.png) |
| Balanced routes | Short alleys and a bridge | Longer lanes and raised paths |

## Controls

| Keys | Action |
| --- | --- |
| WASD · Shift · Space | Move, walk and jump. Hold a direction through takeoff to land on low crates. |
| Mouse · Left click · R | Look, use the equipped item and reload. |
| 1 · 2 · 3 · 6 | Primary, sidearm, knife and karambit during a round. |
| B · Enter | Open the loadout when available and confirm your selection. |
| X · I | Toggle the silencer or inspect. |
| P · T | Enter or leave solo practice and toggle dummy movement. |
| Esc | Return to the menu. The round clock continues. |

Use **Keybinds** to change controls. If the pointer stays visible, click the game once or choose **Free cursor**. To recover a dropped connection, reload the original tab within 60 seconds. Both players can ready up again with the score intact. **Leave room** immediately releases the seat.

## Hosting and privacy

Breakline uses [Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) for temporary play sessions. No game account, domain or payment is required. The relay handles the connection, and anyone with a complete link can open it. Treat invitations as private. Avoid posting them publicly. The address changes on a new hosting session.

The online host serves game resources and match traffic from a separate game process. Scores and rooms live in memory. Preferences stay in your browser. Replays and feedback files save to your device. A temporary lobby depends on its host computer and the relay service. A busy network, system sleep or a service interruption can end a session.

The first online launch fetches the platform-specific [cloudflared 2026.12.0 release](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.0) directly from GitHub. The game checks its SHA-256 before running it. The separate helper is distributed under [Apache 2.0](https://github.com/cloudflare/cloudflared/blob/2026.12.0/LICENSE). See [third-party credits](notices/THIRD-PARTY-NOTICES.md) for the game components. Playable ZIPs include the Node.js license.

## Run from source

With Node.js 26 and npm installed, run `npm ci`, then `npm start`. Open [the local game](http://127.0.0.1:4181/). Use `npm run online` for a temporary internet lobby, `npm run stop:online` to stop it, or `npm run lan` for a trusted local network.

Run `npm test` for the simulation and server tests. Install the browser for local integration tests with `npx playwright install chromium`. Then use `npm run playtest` for a match or `npm run review:online` to test two isolated rooms on loopback. The browser tests mute audio.
