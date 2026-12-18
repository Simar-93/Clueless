# Outfit Builder App — Feature List

## 1. Authentication (entry point)
- No landing page — a visited link goes straight to login
- Login page — email/password **or** "Continue with Google"
- Signup page — email/password only (asks for a display name manually)
- Google sign-in auto-creates the account and auto-populates profile info (display name, avatar) from the Google profile — no extra onboarding step
- Supabase Auth (email/password + Google OAuth)
- Authenticated session/route protection for the rest of the app
- Logout

## 2. Main navigation (post-login)
Five top-level tabs:
- **Home**
- **Closet**
- **Create outfit**
- **Saved outfits**
- **Profile**

## 3. Home
- Personalized greeting — "Hi [name], what will be your outfit today?"
- Quick-action shortcuts: "Create outfit" and "Add item"
- Recently added closet items (small strip/grid, tappable through to Closet)
- Default landing screen right after login

## 4. Closet
- Major categories (Tops, Bottoms, Footwear, Accessories, etc.)
- User-created custom subsections within each category, private per user
- "+ Add item" action (inside Closet):
  - Category dropdown
  - Subsection dropdown (or create new subsection inline)
  - Image upload
  - Item name/label
  - Automatic background removal on every upload (stores original + cleaned cutout)
- "+ Add subsection" action within a category
- Grid view of items per category/subsection
- Edit/delete clothing items

## 5. Create outfit (Canvas)
- Fixed-size canvas
- Free drag-and-drop positioning of clothing items
- Multiple items per category allowed in one outfit (e.g., two tops)
- Per-item resizing (scale)
- Per-item rotation
- Layer ordering (z-index / bring forward-backward)
- Item duplication on canvas
- Delete item from canvas
- Undo button for canvas edits
- Save button — updates the same outfit in place if editing an existing one
- Export canvas as an image (PNG)

## 6. Saved outfits
- Saved = favorited (single unified list, no separate favorite concept)
- Gallery view of all saved outfits
- Reload a saved outfit into the Create Outfit canvas for editing
- Delete a saved outfit

## 7. Profile
- Account info
- Logout
- Open for future settings (default canvas size, theme, etc.)

## 8. Backend / Data (Supabase)
- Auth: `auth.users` (email/password + Google OAuth)
- Tables: `profiles`, `categories`, `subcategories`, `clothing_items` (with `image_url` + `cleaned_image_url`), `outfits`, `outfit_items` (with `position_x`, `position_y`, `scale`, `rotation`, `z_index`)
- Row Level Security on all user-owned tables, scoped to `auth.uid()`
- Storage bucket for clothing images, folder-per-user, with matching storage policies
- Edge Function for background removal, triggered on upload
- Trigger/logic to populate `profiles` from Google metadata on first OAuth sign-in

## 9. Access model
- Private per-user wardrobes and outfits, with architecture that allows sharing to be added later

## Not in scope (explicitly deferred)
- Landing/marketing page
- Moodboards (separate from the outfit canvas)
- Outfit sharing between users
- Weather/calendar-based outfit suggestions

## Design direction (in progress)
- Pink-toned palette: Rosewood/Berry accents on a blush canvas background, warm ink text, brass detail — muted/editorial rather than bright/pastel
- Typography: editorial serif for headlines, clean sans for UI — exact fonts still TBD
- Still open: app name, icon/illustration style, dark mode, reference brands for tone