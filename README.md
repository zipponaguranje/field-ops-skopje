# Field Ops — Skopje Campaign

A top-down arcade survival game set across five stylised Skopje-inspired locations. The public site is served from `index.html`; it loads the self-contained game payload from this public repository and reconstructs it in-browser. No external images, sound files, CDNs, or backend services are required.

## Play

- **Desktop:** https://zipponaguranje.github.io/field-ops-skopje/
- **Mobile version:** https://zipponaguranje.github.io/field-ops-skopje/mobile.html

The mobile page is a separate touch-oriented launcher for the same campaign and save data. It is designed for phones, supports portrait and landscape layouts, and recommends landscape for the battlefield.

## Run locally

Open `field_ops_skopje_campaign_v9.html` if you have downloaded the standalone game separately. The repository's root `index.html` is a web loader and must be served from a web host to retrieve the public game data. For GitHub Pages, follow the setup below.

## Controls

- **WASD / Arrow keys** — move
- **Mouse / touch the battlefield** — aim
- **Left click / Space / FIRE** — fire
- **F / USE** — interact with a nearby supply cache or sector device
- **Q / PERK** — activate the selected perk
- **E / CYCLE** — cycle unlocked perks
- **P / PAUSE** — pause / resume

On mobile, use the on-screen directional pad and action buttons. Landscape orientation is recommended. Touch aim is routed to the game canvas; device/browser behavior can vary, so test on the target phone.

## Interactive environment

- Crates can be shot apart and may reveal supply drops.
- Fuel drums take damage and explode, damaging nearby hostiles and the player if too close.
- Barricades block movement and projectiles, and can be destroyed.
- Solid cover blocks both player and enemy rounds.
- Green supply caches can be opened at close range with **F** to restore health and grant XP.
- Each sector has a unique field device with a gameplay effect: bridge alarm, fortress signal, cable winch, market shutters, or rescue winch.
- The mini-map shows environmental objects, enemy entry points, hostiles, and incoming rounds.

## Campaign locations

1. Stone Bridge & Macedonia Square
2. Kale Fortress
3. Vodno & Millennium Cross
4. Old Bazaar
5. Matka Canyon

Maps are stylised, not to scale. Opposing units are fictional arcade enemies and are not tied to any real-world religion, ethnicity, or nationality.

## Progression and audio

Operator upgrades, level, XP, and perk unlocks are saved in the current browser's local storage and do not automatically sync between devices. The menu and gameplay have separate original synthesised themes. Audio starts after the first user gesture because browsers restrict autoplay.

## Publish the public game with GitHub Pages

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Set **Branch** to `main` and folder to `/(root)`, then click **Save**.
4. GitHub Pages publishes the root `index.html` and the additional `mobile.html` entry point.

The game data is split into checksum-verified chunks under `assets/field-ops-html/` so repository API transfers remain reliable. The root loader joins and decompresses them automatically.
