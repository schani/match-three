# Threesies

**[Play in your browser](https://schani.github.io/match-three/)**

<a href="https://schani.github.io/match-three/"><img src="concept/threesies/whirl-c-card.webp" width="600" alt="Black stone with a red ring, blue ice with a snow crystal and a laughing pink cartoon heart whirl around one point."></a>

Swap neighbors to match three or more. Three levels:

- **[The Tenants](game/tenants/README.md)**: pay the rent in a house of gummy tenants before the Landlord's watch runs out.
- **The Spillway**: break stones to push back the rising water. Keep swapping during cascades to extend your chain.
- **First Crystal**: ice, in the snow.

## Run locally

Run `npm ci`, `npm run build`, then `npm start`. `npm test` checks rules and physics, `npm run test:pwa` the whole app offline. After changing The Tenants' art or sounds, run `npm run pack` before the build.

[game/app.mjs](game/app.mjs) sets the app's name, icon and link preview; [concept/threesies](concept/threesies/whirl.jpg) has others to pick from.

GitHub Pages publishes `dist/` from `main`. Commit the rebuilt files with your changes.
