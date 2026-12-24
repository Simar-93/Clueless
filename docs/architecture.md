# Clueless architecture

Clueless is a private digital wardrobe and desktop outfit editor. The first release lets the owner photograph and organize garments, assemble outfits, and save and reopen them. Home surfaces recent items and shortcuts. Closet, Create outfit, Saved outfits, and Profile complete the five-tab navigation. There is no marketing page. [Design](design.md) governs all UI decisions, including the pastel palette and Caveat, Quicksand, and Nunito typography. [Features](feature.md) describes the broader product.

## MVP and deferred work

- Desktop browsers get the full editor, including drag, scale, rotate, layer ordering, duplicate, remove, and undo. Provide keyboard-operable controls for each action. Phone and tablet browsers can open and navigate the site. Defer touch-optimized editing and installable app support.
- Include garment upload, local background removal, category and custom subsection organization, metadata edits, and removal from the wardrobe. Ask users to lay the garment flat against a neutral background. Keep the original available as a fallback. Saved outfits retain archived garments and remain editable. Each saved outfit is already a favorite.
- Keep hosted access closed. Provision one owner account manually with email/password. Keep public signup and invitations disabled. The schema isolates private data per account. Profile shows account information and logout.
- Defer Google login, PNG export, sharing, moodboards, weather and calendar suggestions, dark mode, and profile preferences.

## Stack and boundaries

| Layer | Choice and tradeoff |
|---|---|
| Web | React, TypeScript, Vite, and React Router. A client-rendered app fits a signed-in tool with no public landing page. Next.js would add server routing and rendering that the MVP does not need. |
| Data | Supabase Auth, Postgres, and private Storage. Keep migrations and policies in Git. Use the Supabase client directly for routine operations and SQL functions for atomic writes. A standalone API would add a deployment and duplicate authorization checks. |
| Editor | React Konva for the scene and transforms. Keep the document in plain TypeScript so persistence has no canvas-library dependency. Use ordinary DOM controls for keyboard access. Custom Canvas rendering would require maintaining selection, hit testing, and transforms ourselves. |
| Image processing | The technical lead approved U²-Net small for browser-side inference. Our worker owns image decoding, segmentation, mask compositing, and error handling. The app bundles a Clueless ONNX conversion of the author’s Apache 2.0 checkpoint with its license and attribution. Its primary mask matched the benchmark export on all eight test photos. Training from scratch would add a dataset and a separate ML project. |
| Hosting | Vercel serves the Vite application and bundled assets. Supabase owns authentication, persistence, and storage. No hosted background-removal provider or production server process is required. [Vite deployment guide](https://vercel.com/docs/frameworks/frontend/vite) |

## Data model

Use UUIDs for mutable entities and timestamps for creation and updates. Store private object keys in Postgres and resolve them to short-lived signed URLs when needed.

| Table | Fields and invariants |
|---|---|
| `profiles` | `id` references the auth user. `display_name` is the authoritative display name. Provision the profile with the account. |
| `categories` | Global, read-only seeded rows with stable slug, label, and sort order. Start with Tops, Bottoms, Dresses, Outerwear, Footwear, and Accessories. |
| `subcategories` | `id`, `user_id`, `category_id`, name. Trim names and enforce unique case-insensitive names within owner and category. |
| `clothing_items` | `id`, `user_id`, `category_id`, optional `subcategory_id`, label, original object key, optional cutout key, processing status, optional `archived_at`. The subsection must belong to the same owner and category. Images are immutable once attached, so wardrobe metadata edits cannot change a saved composition. |
| `outfits` | `id`, `user_id`, name, logical canvas width and height, revision, timestamps. Use a 960 × 720 logical canvas for new outfits. |
| `outfit_items` | Instance UUID, `user_id`, `outfit_id`, `clothing_item_id`, center `position_x` and `position_y`, positive scale, clockwise rotation in degrees, and contiguous `z_index`. Multiple instances may point to one garment. Enforce same-owner references and cascade instance deletion when the outfit is deleted. |

Apply owner-scoped row-level security to all private tables and enforce same-owner foreign keys in the schema. Use a private garment bucket with owner-prefixed keys such as `<user-id>/<item-id>/original`. Restrict storage reads and writes by authenticated owner. Never expose a privileged key in the frontend. Index closet reads by owner and category and outfit reads by owner and update time. [Database row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)

## API and state

- **Session and reads** use Supabase Auth and typed queries. Guard routes before rendering private content and clear cached private data on logout or account change. Closet queries exclude archived rows. Outfit detail includes archived items it references. Home reads the latest eight active items. The gallery lists outfits newest-updated first and uses a read-only rendering of the saved layout for its preview.
- **Garment writes** use authenticated storage uploads and typed database mutations. Validate JPEG, PNG, or WebP and a 10 MiB input limit. Generate the item ID before uploading. Attempt local removal on every upload. Upload the original and successful cutout to the item prefix. If processing fails, let the user save with the original and retry from Closet. Use the original when a cutout is missing. Retry a failed upload with the same item ID and object keys. Clean up objects from abandoned submissions and test recovery when a database write fails after storage upload. Closet removal sets `archived_at` and retains the row and both assets.
- **Outfit writes** use `save_outfit(outfit_id, expected_revision, name, canvas_width, canvas_height, items)`. The client generates a stable outfit UUID for a new draft and supplies revision zero. In one transaction, validate ownership, readable garment references, unique instance IDs, finite transforms and valid layering, then create or update the outfit and replace its placements. Return the outfit ID and new revision. A stale revision leaves the saved outfit intact and the local draft open. Recover an uncertain save by re-reading the outfit before retrying. Delete the outfit through an owner-scoped mutation.
- **Server state** is loaded through the account-scoped repositories and held in feature-local React state. Closet mutations reload the relevant lists. Saved outfits reload when the gallery opens. Image URLs are signed on demand, with periodic refresh in the outfit views.
- **Editor state** lives in a feature-local reducer with a plain document, selection, dirty state, and undo history. Commit one undo entry per completed gesture. Scale the viewport independently from saved coordinates and preserve image aspect ratio. Warn before leaving a dirty editor. Save updates the current outfit ID in place, and a failed save preserves the draft.
- **Local image processing** uses a lazily loaded worker and self-hosted runtime and model files. Fetching these assets sends no photo data. Test requests during processing and verify images are transmitted only through the app's private storage operations. Retain the original as the source for retries. PNG export can later reuse the editor scene after verifying image loading and export behavior.

## Release and open design details

Use local Supabase for migrations and fixtures, a separate Supabase project for Vercel previews, and a production project for the owner’s wardrobe. Run formatting checks, lint, type checking, unit tests, database policy tests, and Playwright before release. Apply compatible database migrations before publishing the frontend. Smoke-test auth and the upload → compose → save → reopen flow in preview. Keep environment secrets in the relevant service and require technical-lead approval before push, merge, or production release.

Supabase and Vercel projects are required for a hosted release. CLI and dashboard access are sufficient. Use the installed frontend-design skill for UI work. Bundle the three design fonts and, after license review, the local model assets. Google Cloud OAuth credentials are a later dependency when Google login is scheduled.

Open design details for review include the final app name, icon style, and the exact compact editor treatment in phone and tablet browsers. Use Clueless and simple line icons as working defaults. Keep the same responsive navigation and allow viewing saved compositions on narrow screens.
