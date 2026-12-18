# Clueless development tasks

[Architecture](architecture.md) defines the interfaces and release scope. [Design](design.md) is the UI source of truth. The technical lead approves contracts, reviews each integration, and authorizes pushes, merges, and deployment.

| Task | Depends on | Owner | Acceptance criteria |
|---|---|---|---|
| 1. Bootstrap and contracts | Architecture approval | Lead | Vite and TypeScript build from a clean checkout. CI can run lint, type checking and tests. Share typed garment, outfit and editor interfaces, route paths, and sample fixtures before parallel work starts. Document environment variable names without values. |
| 2. Database and private storage | 1 | Data | Migrations recreate the schema, seed categories, and enforce owner and category relationships. Tests with two users and an unauthenticated client prove that rows and objects cannot be read or edited across accounts. |
| 3. Session and app shell | 1 | Frontend | A provisioned user signs in and lands on Home. Direct links require a session. Logout clears private UI state. All five routes are reachable, focus is visible, and narrow browser layouts remain navigable. Integrate with real Auth after task 2. |
| 4. Local segmentation spike | 1 | Images | Test licensed candidates on representative tops, bottoms, footwear and accessories against busy and plain backgrounds. Record quality, model size, memory and latency on the lead’s desktop. Verify zero outbound photo traffic during inference and demonstrate the original-image fallback. Lead approves the model before integration. |
| 5. Editor with fixtures | 1 | Editor | Add multiple garments from one category, move, scale, rotate, reorder, duplicate, remove and undo. Keyboard controls cover all edits. One gesture produces one undo entry. Resize the browser and verify stored geometry stays fixed. |
| 6. Closet and Home | 2, 3 | Frontend | Create subsections inline, upload a photo, edit garment metadata, and remove a garment from the active wardrobe. Home shows up to eight recent active items and opens the relevant actions. Cover loading, empty and error states. Begin UI work with fixtures. |
| 7. Image pipeline integration | 4, 6 | Images | Accepted images attempt local removal and store original plus cutout on success. Decode, inference and upload failures have recovery paths. A garment saved with its original can be retried. A failed DB write after an upload can be retried without duplicate rows. |
| 8. Outfit persistence | 2 | Data | Create, update, load and delete are exercised against local Supabase. A stale or invalid save changes no placements. Cross-account garment references are rejected. Archiving a garment preserves existing outfit references and asset access. |
| 9. Saved gallery and editor integration | 3, 5, 6, 8 | Editor | Save and reopen the same outfit with matching position, scale, rotation and stacking. Update preserves outfit ID. Delete removes only the outfit and its placements. Archived garments still render in existing outfits and disappear from the picker. |
| 10. Release verification | 7, 9 | Lead and workstream owners | Desktop end-to-end workflow passes with real auth, storage and database. Verify two-account isolation, retry behavior, keyboard controls and compact navigation. Inspect rendered Home, Closet and editor against the design specification, then smoke-test the preview deployment. |

## Parallel execution and handoffs

Once task 1 lands, use separate branches or worktrees for Data, Frontend, Editor and Images. Data owns migrations and generated database types. Frontend owns the shell and wardrobe screens. Editor owns geometry and the saved gallery. Images owns the worker and image pipeline. Start tasks 2–5 together. The integration points are typed repository calls, the plain editor document, and the worker’s image-in/cutout-or-error contract. Route shared contract changes through the lead before dependent agents adopt them.

Keep each review small and independently runnable. Include intent, changed files, tradeoffs, checks and any unresolved issues. Explain SQL ownership constraints, reducer and undo mechanics, and browser-worker decisions in the relevant review so the lead can evaluate the design and learn the pattern. Use the frontend-design skill for every UI change.

## Test and deployment gates

- Use Vitest for transforms, serialization, undo, and image workflow state transitions. Use Supabase database tests for isolation, reference integrity and transactional saves. Use Playwright for desktop user journeys and narrow-browser navigation.
- CI runs lint, type checking, unit and integration checks, and the production build. Test Chrome and Firefox for the desktop release, with a Safari smoke test where available. Use fake garment fixtures in shared environments.
- Deploy a Vercel preview against a separate Supabase project. Verify protected deep links, provisioned login, one end-to-end wardrobe flow, account separation and error recovery. The lead approves compatible migrations and the production deploy. Check deployment logs and repeat the smoke test after release.
- Schedule Google OAuth and PNG export in the next milestone after the MVP passes release checks. Track touch editing and sharing separately because they introduce new interaction and access rules.
