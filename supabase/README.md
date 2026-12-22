# Local data setup

Run the Supabase CLI with Docker from the repository root.

```sh
supabase start
supabase db reset
supabase test db
```

The migrations seed shared categories and keep database and storage access private. The test suite uses two authenticated database identities and the anonymous role. For manual testing, provision a local user and matching profile with its auth UUID and display name. Public signup is disabled in local config. The email provider stays enabled so a manually provisioned owner can sign in with a password.

Use the private `garments` bucket and canonical paths `<user-id>/<item-id>/original` and `<user-id>/<item-id>/cutout.png`. Object writes are create-only. A retry of the same upload should recognize an existing object at the stable key and continue. Cleanup may delete unattached uploads. Archived garment records keep their attached objects.

Authenticated users can read and delete outfits under row-level policies. The save function is the only client path for creating or updating outfit documents.

For a future hosted release, disable **Allow new users to sign up** in the project's Auth settings. Create the owner through the administrator dashboard, then add the matching `public.profiles` row with that user's UUID and chosen `display_name`. The profile table is the display-name source of truth. No hosted project settings are changed by this work.

[Supabase database testing](https://supabase.com/docs/guides/database/testing) · [Private storage policies](https://supabase.com/docs/guides/storage/security/access-control)

## Outfit persistence

`save_outfit` is the single write path for creating or changing an outfit.
After deriving the owner from the authenticated session, it claims the outfit
by primary key on create or by owner and expected revision on update. It
replaces placements in the same transaction. Invalid placements roll back the
revision and previous composition. The client can reload after receiving
`stale_revision`.

`createOutfitRepository` accepts a typed request function rooted at Supabase
`/rest/v1/`. The caller supplies the publishable key and current session token,
throws for non-success responses, and handles empty DELETE responses.
The repository maps database fields to the shared contracts.

In a disposable local stack, run `node supabase/tests/outfit_smoke.mjs`
from the repository root after `supabase start`. It provisions two temporary
users, verifies concurrent saves and the repository through Auth and PostgREST,
then removes both accounts.
