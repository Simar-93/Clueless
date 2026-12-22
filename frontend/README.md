# Frontend bootstrap

Use Node.js 24 and npm. From this directory run:

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to connect the app shell to your Supabase project. Apply Task 2's migrations and provision an email/password account with a matching profile row. The shell reads `profiles.display_name` for the greeting and Profile screen. Keep privileged Supabase credentials outside the frontend. Without this configuration, the dev server shows the setup screen.

The shell accepts an injectable `Auth` adapter for local browser fixtures. Verify the real sign-in and sign-out flow against a configured Supabase environment. Protected browser paths use client-side routing, so the deployment must serve the Vite entry document on direct route requests.

## Agent handoff

- **Data** implements the repository interfaces in [wardrobe.ts](src/contracts/wardrobe.ts) and [outfits.ts](src/contracts/outfits.ts). Map database snake_case fields to these camelCase types at the database boundary. Translate stale save revisions to the typed result and surface other failures as errors.
- **App shell** uses [routes.ts](src/contracts/routes.ts). Redirect the entry based on the session. The five tabs are Home, Closet, Create outfit, Saved outfits, and Profile. The edit path opens the editor for a saved outfit. These paths are a contract for Task 3 to implement.
- **Editor** uses `OutfitDocument` as serializable scene data. Selection, undo and viewport scale stay local to the editor. [Fixtures](src/contracts/fixtures.ts) include an outfit with a duplicate category, an archived garment, and local placeholder images to exercise the saved view without data services.
- **Images** implements `RemoveBackground` with local processing. Expected failures use the typed result. Test photo decoding and removal with representative local images. The synthetic fixture art only exercises layout and image loading.

See the [architecture](../docs/architecture.md) and [task sequence](../docs/tasks.md) for ownership and acceptance criteria.

## Task 6 integration

Closet and Home receive an account-scoped wardrobe repository. The production adapter uses the same Supabase client as Auth and expects the Task 2 tables and private `garments` bucket. To exercise the flows before the database is available, inject a fixture repository in `App`.

The shared `RemoveBackground` implementation runs before a new upload. If processing is unavailable, the wardrobe saves the original and offers **Retry background removal**. A retry downloads the stored original from private Storage, processes it locally, and attaches the PNG using its immutable object key. The add form retains the same submission ID and processed result when an item write needs to be retried.

See [Local cutout pipeline](src/images/README.md) for model and development setup.
