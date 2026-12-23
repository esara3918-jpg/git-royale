# Git Royale

A multiplayer battle royale that runs in the browser (Three.js), with an iOS build via Capacitor.

- **Multiplayer:** Node.js + WebSocket server. Each world is a room with up to 40 players. There are no bots: a round starts when at least 2 real players are in the lobby.
- **Five worlds:** Crystal Isle, Sandstone Ruins, Frostpeak Summit, Neon Metropolis, and Galaxy Outpost (low gravity, a galaxy sky, and flying cars). Each has its own terrain, sky, fog, and layout, generated from a fixed seed.
- **Legendary characters:** 8 original characters in five rarity tiers. Legendary and mythic ones glow.
- **Six languages:** English, Arabic (RTL), French, Spanish, German, Turkish.
- **Server-authoritative combat:** hits, storm damage, pickups, and eliminations are decided on the server.

## Play

- **Play in the browser:** https://esara3918-jpg.github.io/git-royale/
- **Server address:** `wss://git-royale.fly.dev` (paste it into the **Server** field in the menu)
- **One-click link:** https://esara3918-jpg.github.io/git-royale/?server=wss://git-royale.fly.dev

A round needs 2 players, so ask a friend to join the same world at the same time. Server status: https://git-royale.fly.dev/health (shows `ok · build … · bots=off` when the latest server is running).

## Run locally

```bash
npm install
npm start          # open http://localhost:8080
```

The same server serves the game files and the WebSocket endpoint, so one process is enough.

## Deploy

- **Server (required for multiplayer):** build the included `Dockerfile` and run it on any container host (Render, Fly.io, Railway, a VPS). It listens on `$PORT`.
- **GitHub Pages:** `.github/workflows/pages.yml` publishes the client only. A visitor must paste your server address (`wss://…`) into the Server field, or open the page with `?server=wss://your-server`.
- **iOS (.ipa):** `.github/workflows/ios-ipa.yml` builds an **unsigned** `.ipa` on macOS. You must re-sign it (Sideloadly, AltStore, or an Apple Developer certificate) before installing it on a device.

## Controls

| Action | PC | Mobile |
|---|---|---|
| Move | WASD / arrows | Left stick |
| Look | Mouse (after click) | Drag on the right side |
| Fire | Left click | FIRE button |
| Jump | Space | JUMP button |
| Reload | R | RELOAD button |
| Enter / exit flying car (Galaxy) | E | ENTER button |
| Fly up / down in the car | Space / C | JUMP / DOWN buttons |

## Project layout

- `index.html`: client (rendering, input, HUD, menus).
- `shared/world.js`: world definitions, deterministic generation, movement, weapons, skins. Used by both client and server.
- `i18n.js`: translations. To add a language, add an entry to `STRINGS` and `LANGS`.
- `server/server.js`: rooms, rounds, storm, bots, combat, snapshots.
- `vendor/three.module.min.js`: Three.js r170.

## Limits

- Movement is trusted from the client (no server-side physics). Fine for friends, not for competitive play.
- Not implemented yet: building, emotes, a cosmetics shop, accounts, and friends lists.
- The characters are simple block models built in code, not detailed meshes.
