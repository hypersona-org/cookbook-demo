# Family cookbook

A family cookbook with no backend of its own, on [Hypersona](https://hypersona.org). The recipes live in the family's own Hypersona, saved as the shared [Recipe](https://shapehub.org/hypersona/food) kind, so any app or agent the family allows can use them too.

![The family cookbook: six recipes with who wrote them, filters and the What do you have? search](docs/screenshot.png)

- **Ingredients that scale.** Change the servings and every amount follows, in the fractions a cook writes (½, ¼).
- **Steps one at a time.** Cook mode shows one step, the ingredients it needs, and keeps the screen on.
- **"What do you have?"** Type what is in the fridge, such as `leeks, chicken, half a lemon`, and see which recipes use it.
- **Where each recipe came from.** Who wrote it, and a photo of the handwritten card it was read from.
- **A card for every recipe.** A recipe without a photo shows its own index card with the first four ingredients, on a colour per category.
- **Agents help.** Give Claude, connected to Hypersona, a photo of a recipe card and say "Add this to my cookbook". It reads the card and stores the recipe as a Recipe. Ask it "What can I make with leeks?" and it answers from your own recipes.

It runs at https://hypersona-org.github.io/cookbook-demo/ against the production Hypersona.

**Its own client ID.** The app's client ID is `https://hypersona-org.github.io/cookbook-demo/client.json`, a client ID document the build writes next to the app ([`scripts/client-document.mjs`](scripts/client-document.mjs)): the name, the logo, the terms and privacy notice, and the one redirect address `https://hypersona-org.github.io/cookbook-demo/`. `.github/workflows/pages.yml` builds it for `PUBLIC_URL` on every push to `main`. Hypersona reads it when someone connects, so the app needs no client ID that Hypersona hosts. A local run is the exception: Hypersona only reads documents from a public `https` address, so `VITE_CLIENT_ID` names a registration for `http://localhost:5173/` instead.

## Run it

You need Node 22.12 or later and an account on [app.hypersona.org](https://app.hypersona.org).

1. `git clone https://github.com/hypersona-org/cookbook-demo && cd cookbook-demo && npm install`
2. Register the app in the Developer area at `https://app.hypersona.org/admin/developer`: **Register an app**, **Hypersona hosts the client ID document**, redirect URI `http://localhost:5173/`.
3. Make a file named `.env` in the project folder that holds one line, `VITE_CLIENT_ID=<the client ID it shows>`. Write it without quotes, and make it in a text editor rather than with `echo` on Windows: the Command Prompt keeps the quotes in the file, Vite then finds no `VITE_CLIENT_ID`, the app sends its own `client.json`, and connecting fails with `invalid_client`.
4. `npm run dev`, open `http://localhost:5173/` and press **Connect with Hypersona**. With an empty cookbook, **Add three sample recipes** gives you something to cook.

`npm run lint` runs ESLint (typescript-eslint and eslint-plugin-vue), `npm run typecheck` runs `vue-tsc` and `npm test` runs the unit tests (Vitest) of the text helpers in `src/cookbook.ts` and of the move in `src/earlier.ts`; the Pages workflow runs all three on every pull request.

`.github/workflows/sonar.yml` runs SonarQube Cloud on every pull request and every push to `main` (project `hypersona-org_cookbook-demo`, settings in `sonar-project.properties`), with the coverage of `npm run coverage` (the unit tests and the client ID document check). It needs no token in the repository: it signs in with the workflow's own GitHub identity (secretless analysis). Coverage counts the logic modules only: the screens (`.vue`), `src/main.ts` and the SDK wiring in `src/cookbook.ts` are left out.

`npm run e2e` runs the phone checks in a browser (Playwright, Chromium on a Pixel 7 screen) against the page a person sees before connecting, and against the home page and the Add a recipe dialog on their own (`e2e/*.html`), so it needs no Hypersona. Run `npx playwright install chromium` once first.

## The shape

Recipes are the `Recipe` of `food`, a package that comes with Hypersona: its name, servings, times, ingredients, utensils, steps, categories, source, notes and photos, with the ingredients and steps stored inside it. The cookbook declares it under `dependencies` in `hypersona.json`, and `src/recipe.ts` is its generated type. The photo of a handwritten card is a link in `basedOn`, what the recipe was made from.

### Recipes from before

Until version 1.2 the cookbook saved recipes in a kind of its own, `recipes`. It still shows those, and saves none.

- A connection from before does not give the shared kind yet. The home page asks for it once and says why, and nobody can add a recipe until it is allowed. The recipes that are there stay readable.
- After that the home page offers to move the earlier recipes. Each one is copied to the shared kind first, and deleted only when its copy was read back. When a copy fails the move stops, and trying again goes on from there without a second copy.
- A moved recipe has a new address. A link to the old one, kept in another app, no longer opens it, and a recipe shared with someone has to be shared again. The notice says so.
- A recipe that holds something another app added outside the kind stays where it is, because its copy would not have it. The notice says how many stay. An `@id` that an assistant gave an ingredient or a step counts as such a thing.

`src/earlier.ts` holds the move, and `src/cookbookRecipe.ts` the generated type of the earlier kind. The rest of this section is about that `recipes` package, which this repository still owns.

`hypersona.json` names the `recipes` 1.1.0 package, and `shape/recipes.ttl` holds its shapes, written with relative IRIs (`<#Recipe>`, terms `<../recipes#>`) so the same file publishes to any Hypersona: a `Recipe` (name, servings, minutes, ingredients, utensils, steps, categories, source, notes, a photo of the dish and of the card), with `Ingredient` (name, amount, unit, position), `Tool` (a utensil: name, position) and `Step` (text, position, minutes, note, a photo) stored inside it. Version 1.0.0 had no utensils and no step photos. `npx hypersona shapes build --base <url>` prints the package as it is sent there.

Photos are journal photos (`https://hypersona.org/shapehub/journal@1.0.0#Photo`), so Chronicle shows them too. A package published by a developer cannot define a file kind yet.

`.github/workflows/shapes.yml` checks the package on staging and production for every pull request. Every change on `main` saves it as a draft on both (`hypersona shapes publish --draft`), which only the developer's own account can use, so you try the app against the draft before anyone else can use it. Merging the release pull request releases the tested draft on both (`hypersona shapes release`), then checks that the generated types match what production serves; see [Releases](#releases). The publish credentials are in the repository secrets. A published version never changes: to change the shape, raise the version.

`src/recipe.ts` and `src/cookbookRecipe.ts` are generated from what production serves for the two packages, never written by hand. `hypersona.lock.json` pins the version of `food`:

```shell
npm run kinds   # hypersona shapes pull
```

## How it works

- `OAuthSession` and the `<hypersona-connect>` button handle sign-in and consent (OAuth with PKCE). The app asks to keep recipes, and only to read and add photos, since photos are a kind Chronicle keeps too. The person decides.
- **Install it.** It is a PWA: add it to your home screen or install it from the browser's address bar, and the app opens offline too. `vite-plugin-pwa` writes the manifest and a service worker that caches only the app's own files and its fonts; your data syncs through `openSync`, never through that cache.
- `openSync` keeps a copy of the recipes on the device, shows each change at once and stores it in the background, also offline. The cookbook opens it twice, for the shared recipes and for the earlier ones, and shows both as one list.
- A photo is posted as its own file to the root of the person's storage with `bearerFetch`, typed as a journal photo; the recipe links to it.

## Make your own

This app is meant to be copied. Your copy keeps the people's data in their own Hypersona, so you still run no backend.

1. **Copy it.** Fork the repository, or clone it and start a new history (`rm -rf .git && git init`). Follow [Run it](#run-it) to run your copy on your machine; it needs its own app registration for `http://localhost:5173/`.
2. **Pick your kind of data.** A new cookbook needs only the shared `food` package: remove `shape/`, `publish` in `hypersona.json`, `.github/workflows/shapes.yml` and what `src/earlier.ts` does, which are for recipes from before. The `recipes` package is published under the developer name `laurens`, so you cannot publish it again. `npx hypersona search <words>` lists the shapes on [ShapeHub](https://shapehub.org), and `npx hypersona add <package>` adds one to `hypersona.json` and writes its TypeScript binding. When no shape fits, publish your own package under your developer name: see [Publish a shape](https://developer.hypersona.org/shapes/publish/).
3. **Name it.** Change the name in `clientDocument(...)` in `vite.config.ts`: it is the name people see when they connect.
4. **Put it online.** Set `PUBLIC_URL` in `.github/workflows/pages.yml` to your app's address. The build serves `client.json` there, and that address is your app's client ID. Register it under **I host my own document** in the Developer area, then ask for a review: until the review, only you can connect to it. See [Register your app](https://developer.hypersona.org/apps/register/).
Prefer to let a coding agent do it? Give Claude Code, Cursor or Codex the [Hypersona agent skill](https://developer.hypersona.org/agents/skill/) and this repository.

## Releases

[release-please](https://github.com/googleapis/release-please) keeps one release pull request open on `main`. It collects the Conventional Commits since the last release: `fix:` raises the patch version, `feat:` the minor version, and `chore:`, `ci:` and `docs:` (Dependabot's `chore(deps):` too) release nothing. The pull request updates `CHANGELOG.md` and the version in `package.json`.

1. Merge your changes to `main`. A change to the package saves it as a draft on staging and production. The live app does not change.
2. Try the changes against the draft with the developer's account, locally with `npm run dev`.
3. Merge the release pull request. That tags `vX.Y.Z` and makes the GitHub release, and `.github/workflows/release.yml` then runs Shapes on the tag, which releases the package on both, and then Pages, which publishes the app from the tag.

The app's version (the tag) and the package's version (`publish.version` in `hypersona.json`) are separate. A release releases the package version the manifest names, and leaves a version that is already published alone, so raise `publish.version` yourself when the kinds change. If a release fails, re-run the failed jobs of its Release run. Do not push `v*` tags by hand, or release-please and the tags drift apart.

## Licence

Apache-2.0. Synthetic recipes only in examples.
