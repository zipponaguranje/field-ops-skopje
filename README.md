# Field Ops — Skopje Campaign

A top-down arcade survival game set across five stylised Skopje-inspired locations. The public site is served from `index.html`; it loads the self-contained game payload from this public repository and reconstructs it in-browser. No external images, sound files, CDNs, or backend services are required.

## Play

- **Desktop:** https://zipponaguranje.github.io/field-ops-skopje/
- **Mobile version:** https://zipponaguranje.github.io/field-ops-skopje/mobile.html

The mobile page is a separate touch-oriented launcher for the same campaign and save data. It asks portrait users to rotate to landscape before deployment. In landscape, the HUD is compact, the side panels and footer are removed, and the battlefield fills the available screen.

## Run locally

Open `field_ops_skopje_campaign_v9.html` if you have downloaded the standalone game separately. The repository's root `index.html` is a web loader and must be served from a web host to retrieve the public game data. For GitHub Pages, follow the setup below.

## Controls

- **WASD / Arrow keys** — move
- **Mouse** — aim
- **Left click / Space** — fire
- **F** — interact with a nearby supply cache or sector device
- **Q** — activate the selected perk
- **E** — cycle unlocked perks
- **P** — pause / resume

On mobile, the left virtual joystick moves the operator; hold and drag the right **AIM + FIRE** pad to aim and shoot. The **USE**, **PERK**, and **SWAP** buttons trigger the corresponding actions. Landscape orientation is required for the mobile battlefield.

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

## Automated browser checks

Every GitHub Pages deployment runs a Chromium Playwright suite for desktop and touch-enabled mobile layouts. It checks page and asset HTTP responses, compressed payload integrity, game startup, wave spawning, keyboard and touch movement, firing, pause/resume, audio toggles, fullscreen, all five sectors and their field devices, terrain modifiers, supply-cache interaction, crate destruction and fuel-drum detonation. It also checks the portrait rotation prompt, landscape HUD, virtual joystick and touch aim/fire controls, and horizontal overflow.

The mobile suite uses a touch-enabled Chromium device emulation; it is not a physical test on a specific Android handset. Test screenshots are uploaded as artifacts to the corresponding [GitHub Actions run](https://github.com/zipponaguranje/field-ops-skopje/actions).

## Publish the public game with GitHub Pages

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. The `Deploy Field Ops to GitHub Pages` workflow runs on pushes to `main` and on manual dispatch.
4. The workflow rebuilds the compressed game payload with the responsive mobile HUD and touch controls, publishes both entry points, then checks that the live pages and all 13 game-data chunks return HTTP 200.

The canonical game data remains split into 13 base64 chunks under `assets/field-ops-html/`. The deployment script decodes, patches, recompresses and re-splits the game payload as part of each Pages build.
