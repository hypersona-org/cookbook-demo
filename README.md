# Family cookbook

A family cookbook with no backend of its own, on [Hypersona](https://hypersona.org). The recipes live in the family's own Hypersona, typed by a `recipes` shape package, so any app or agent the family allows can read them too.

- **Ingredients that scale.** Change the servings and every amount follows, in the fractions a cook writes (½, ¼).
- **Steps one at a time.** Cook mode shows one step, the ingredients it needs, and keeps the screen on.
- **"What do you have?"** Type what is in the fridge, such as `leeks, chicken, half a lemon`, and see which recipes use it.
- **Where each recipe came from.** Who wrote it, and a photo of the handwritten card it was read from.
- **Agents help.** Give Claude, connected to Hypersona, a photo of a recipe card and say "Add this to my cookbook". It reads the card and stores the recipe with the shape. Ask it "What can I make with leeks?" and it answers from your own recipes.

It runs at https://hypersona-org.github.io/cookbook-demo/ against the production Hypersona.

**Its own client ID.** The app's client ID is `https://hypersona-org.github.io/cookbook-demo/client.json`, a client ID document the build writes next to the app ([`scripts/client-document.mjs`](scripts/client-document.mjs)): the name, the logo, the terms and privacy notice, and the one redirect address `https://hypersona-org.github.io/cookbook-demo/`. `.github/workflows/pages.yml` builds it for `PUBLIC_URL` on every push to `main`. Hypersona reads it when someone connects, so the app needs no client ID that Hypersona hosts. A local run is the exception: Hypersona only reads documents from a public `https` address, so `VITE_CLIENT_ID` names a registration for `http://localhost:5173/` instead.

## Run it

You need Node 22 or later and an account on [app.hypersona.org](https://app.hypersona.org).

1. `git clone https://github.com/hypersona-org/cookbook-demo && cd cookbook-demo && npm install`
2. Register the app in the Developer area at `https://app.hypersona.org/admin/developer`: **Register an app**, **Hypersona hosts the client ID document**, redirect URI `http://localhost:5173/`.
3. `echo "VITE_CLIENT_ID=<the client ID it shows>" > .env`
4. `npm run dev`, open `http://localhost:5173/` and press **Connect with Hypersona**. With an empty cookbook, **Add three sample recipes** gives you something to cook.

`npm run lint` runs ESLint (typescript-eslint and eslint-plugin-vue) and `npm run typecheck` runs `vue-tsc`; the Pages workflow runs both on every pull request.

`npm run e2e` runs the phone checks in a browser (Playwright, Chromium on a Pixel 7 screen) against the page a person sees before connecting, so it needs no Hypersona. Run `npx playwright install chromium` once first.

## The shape

`hypersona.json` names the `recipes` package this app owns, and `shape/recipes.ttl` holds its shapes, written with relative IRIs (`<#Recipe>`, terms `<../recipes#>`) so the same file publishes to any Hypersona: a `Recipe` (name, servings, minutes, ingredients, utensils, steps, categories, source, notes, a photo of the dish and of the card), with `Ingredient` (name, amount, unit, position), `Tool` (a utensil: name, position) and `Step` (text, position, minutes, note, a photo) stored inside it. Version 1.0.0 had no utensils and no step photos. The cookbook still reads 1.0.0 recipes and saves one as 1.1.0 when it is next changed. `npx hypersona shapes build --base <url>` prints the package as it is sent there.

Photos are journal photos (`https://hypersona.org/shapehub/journal@1.0.0#Photo`), so Chronicle shows them too. A package published by a developer cannot define a file kind yet.

`.github/workflows/shapes.yml` checks the package on staging and production for every pull request, at the version it would be released as. The package is versioned and released on its own, apart from the app: see [Releases](#releases). The publish credentials are in the repository secrets. A published version never changes.

`src/recipe.ts` is the typed binding generated from what production serves for the package, never written by hand:

```shell
npm run kinds   # hypersona shapes pull
```

## How it works

- `OAuthSession` and the `<hypersona-connect>` button handle sign-in and consent (OAuth with PKCE). The app asks to keep recipes, and only to read and add photos, since photos are a kind Chronicle keeps too. The person decides.
- **Install it.** It is a PWA: add it to your home screen or install it from the browser's address bar, and the app opens offline too. `vite-plugin-pwa` writes the manifest and a service worker that caches only the app's own files and its fonts; your data syncs through `openSync`, never through that cache.
- `openSync` keeps a copy of the recipes on the device, shows each change at once and stores it in the background, also offline.
- A photo is posted as its own file with `bearerFetch`, typed as a journal photo; the recipe links to it.

## Releases

[release-please](https://github.com/googleapis/release-please) keeps two release pull requests open on `main`, one for the app and one for the `recipes` shape package. Each collects the Conventional Commits since its last release: `fix:` raises the patch version, `feat:` the minor version, a `!` after the type (`feat!:`) or a `BREAKING CHANGE:` footer the major version, and `chore:`, `ci:` and `docs:` (Dependabot's `chore(deps):` too) release nothing. A commit counts for the package when it changes `shape/`, and for the app when it changes anything else.

**The shape package.** Its release pull request raises `publish.version` in `hypersona.json` and updates `shape/CHANGELOG.md` and `shape/version.txt`. A grant on a kind covers every version with the same major, so the service refuses a change that needs a new major (a kind's class, or the shape it extends) in a minor or patch: write such a change as `feat!:`. Pull requests are checked at the version their title would give.

1. Merge a change to `shape/` into `main`. release-please updates the package's release pull request, and `.github/workflows/release.yml` saves that version as a draft on staging and production, which only the developer's account can use.
2. Try the draft with the app, locally with `npm run dev`.
3. Merge the package's release pull request. That tags `recipes-vX.Y.Z` and releases the version on both. It never changes after that.
4. Move the app to it: `npm run kinds` writes `src/recipe.ts` for the new version. Open a pull request with the result.

**The app.** Its release pull request updates `CHANGELOG.md` and the version in `package.json`. Merging it tags `vX.Y.Z`, makes the GitHub release, and publishes the app from the tag to Pages. Release the package before an app version that uses it.

If a release fails, re-run the failed jobs of its Release run. Do not push tags by hand, or release-please and the tags drift apart.

## Licence

Apache-2.0. Synthetic recipes only in examples.
