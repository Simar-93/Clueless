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

The dev server provides a React mount for the app-shell task. It needs no Supabase configuration. When implementing Auth and data access, copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Vite exposes these values to the browser. Privileged Supabase credentials belong outside the frontend.

## Agent handoff

- **Data** implements the repository interfaces in [wardrobe.ts](src/contracts/wardrobe.ts) and [outfits.ts](src/contracts/outfits.ts). Map database snake_case fields to these camelCase types at the database boundary. Translate stale save revisions to the typed result and surface other failures as errors.
- **App shell** uses [routes.ts](src/contracts/routes.ts). Redirect the entry based on the session. The five tabs are Home, Closet, Create outfit, Saved outfits, and Profile. The edit path opens the editor for a saved outfit. These paths are a contract for Task 3 to implement.
- **Editor** uses `OutfitDocument` as serializable scene data. Selection, undo and viewport scale stay local to the editor. [Fixtures](src/contracts/fixtures.ts) include an outfit with a duplicate category, an archived garment, and local placeholder images to exercise the saved view without data services.
- **Images** implements `RemoveBackground` with local processing. Expected failures use the typed result. Test photo decoding and removal with representative local images. The synthetic fixture art only exercises layout and image loading.

See the [architecture](../docs/architecture.md) and [task sequence](../docs/tasks.md) for ownership and acceptance criteria.
