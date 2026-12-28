# Clueless

Clueless is a private digital wardrobe and outfit editor. Upload photos of your clothes, turn them into transparent cutouts, and arrange them on a canvas to build outfits you can save and revisit.

[Open Clueless](https://clueless-nine.vercel.app) · [Architecture](docs/architecture.md) · [Project plan](docs/tasks.md)

The live app uses a manually provisioned owner account. Public signup is disabled.

## What it does

- Organize garments in a private Closet with categories and custom subsections.
- Remove photo backgrounds in the browser. Clueless keeps the original and lets you retry if a cutout fails.
- Compose outfits by moving, resizing, rotating, and layering garments. The editor supports undo and keyboard controls.
- Save, reopen, edit, and delete outfits. Archiving a garment hides it from the Closet picker while preserving it in saved outfits.

## How it works

Clueless uses React, TypeScript, Vite, and React Konva. Supabase provides email/password auth, Postgres, and private image storage. Vercel hosts the frontend.

- **On-device cutouts.** A Web Worker runs U²-Net small through ONNX Runtime Web. It applies the model's foreground mask as a transparency layer and produces a PNG. The original and cutout are saved to private storage. [Model and license notes](frontend/src/images/README.md)
- **Retry-safe uploads.** Storage and database writes can fail independently. Retrying an upload reuses the garment ID and object keys, so a retry can finish the original submission.
- **Atomic outfit saves.** Postgres saves the outfit and its placements in one transaction. An expected revision check prevents two browser tabs from silently overwriting one another.
- **Account isolation.** Row-level security scopes database access to the owner. Short-lived signed URLs let the browser display private garment images.

## Run locally

Install Node.js 24, npm, Docker, and the Supabase CLI. From the repository root:

```sh
supabase start
supabase db reset
cd frontend
npm ci
cp .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `frontend/.env.local` using the local project URL and public API key. Provision a local email/password user and matching profile as described in the [Supabase setup guide](supabase/README.md). Run `npm run dev` from `frontend` and open the URL Vite prints.

## Verification

From `frontend`, run lint, type checking, tests, and the build:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

From the repository root with local Supabase running, execute `supabase test db` for database checks. The upload-to-delete flow was smoke-tested locally, on the Vercel preview, and in production.

## Development workflow

The project lead set the MVP scope, approved shared TypeScript contracts, selected the image model after benchmarking, and reviewed the integration and release. Codex agents implemented parallel workstreams in Git worktrees for the frontend, data layer, image processing, and editor. [Task breakdown](docs/tasks.md)
