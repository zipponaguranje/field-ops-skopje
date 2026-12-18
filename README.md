# Field Ops — Skopje Campaign

A standalone top-down arcade survival game set across five stylised Skopje-inspired locations. The game uses procedural Canvas graphics and synthesised audio; it does not depend on external images, sound files, CDNs, or a backend.

## Run locally

Open the published game in a current desktop browser (Chrome or Edge recommended). On first launch, click **Deploy** or press a key to allow browser audio to start.

## Controls

- **WASD / Arrow keys** — move
- **Mouse** — aim
- **Left click / Space** — fire
- **F** — interact with a nearby supply cache or sector device
- **Q** — activate the selected perk
- **E** — cycle unlocked perks
- **P** — pause / resume

## Interactive environment

- Crates can be shot apart and may reveal supply drops.
- Fuel drums take damage and explode, damaging nearby hostiles and the player if too close.
- Barricades block movement and projectiles, and can be destroyed.
- Solid cover blocks both player and enemy rounds.
- Green supply caches can be opened at close range with **F** to restore health and grant XP.
- Each sector has a unique field device with a gameplay effect: bridge alarm, fortress signal, cable winch, market shutters, or rescue winch.
- The mini-map shows active environmental objects, enemy entry points, hostiles, and incoming rounds.

## Campaign locations

1. Stone Bridge & Macedonia Square
2. Kale Fortress
3. Vodno & Millennium Cross
4. Old Bazaar
5. Matka Canyon

The maps are stylised, not to scale. The opposing units are fictional arcade enemies and are not tied to any real-world religion, ethnicity, or nationality.

## Progression and audio

Operator upgrades, level, XP, and perk unlocks are saved in the current browser's local storage. They do not automatically sync between devices. The menu and gameplay have separate original synthesised themes. Audio starts only after a user gesture because browsers restrict autoplay.

## Publish with GitHub Pages

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` or run **Publish Field Ops** from the **Actions** tab.
4. After the workflow succeeds, the public site is available at `https://zipponaguranje.github.io/field-ops-skopje/`.

The repository stores the self-contained HTML in a compressed text payload; the Pages workflow rebuilds `index.html` and deploys it as the site root.
