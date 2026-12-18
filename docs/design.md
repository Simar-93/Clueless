# Outfit Builder App — Design System

## 1. Color

A light, whimsical pastel palette — pink stripes, buttery yellow, soft gold, warm cocoa detail.

| Name | Hex | Role |
|---|---|---|
| Blush stripe | `#F6D9DE` | Soft pink background/stripe element |
| Butter cream | `#FCE7A0` | Warm yellow card backgrounds |
| Golden sun | `#E4C27E` | Soft gold accent — primary buttons, highlights |
| Petal pink | `#E89DB0` | Deeper pink accent — labels, focus rings, script accents |
| Soft white | `#FAF8F4` | Overall page background |
| Cocoa | `#8B6B4A` | Grounding brown — icon strokes, shadow tint base |

Supporting neutrals (for text on colored surfaces):
- Deep plum-brown `#5C2430` — headers on light/pink backgrounds
- Warm brown `#4A3A17` — text on gold/yellow surfaces
- Ash `#6B6558` — secondary/body text
- Muted gold-grey `#8C7A45` — captions, meta text, uppercase labels

**Principle:** shadows and borders are tinted warm (cocoa-based), never pure black/grey, to stay consistent with the palette.

---

## 2. Typography

Three families, each with a distinct job — no more than three, so hierarchy stays legible.

| Level | Font | Weight / Size | Used for |
|---|---|---|---|
| Display / Hero | Caveat | Bold (700), large scale | Home greeting, big one-off emotional moments |
| Section header | Quicksand | Bold (700), ~24px | Tab section titles, category names |
| Card / item title | Nunito | SemiBold (600), ~16px | Clothing item names, outfit names |
| Body | Nunito | Regular (400), ~15px | Descriptions, helper text, form copy |
| Button / UI label | Nunito | Bold (700), ~14px, sentence case | Primary actions ("Create outfit," "Save") |
| Accent / flourish | Caveat | SemiBold (600), smaller scale | Small celebratory notes, empty-state flourishes — used sparingly, never in long text or on buttons |

**Principle:** Caveat carries all the personality (hero + accent, same family, different weight/scale so they feel unified). Quicksand and Nunito carry all structural/functional text for readability.

---

## 3. Spacing & grid

Base unit: **4px**.

Scale: `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`

- Component-internal padding (buttons, small cards): 12–16px
- Section spacing (between cards, form fields): 24px
- Page-level margins/gutters: 32px desktop, 16px narrow windows
- Content should stay centered within a comfortable working width rather than stretching edge-to-edge on wide screens (especially the canvas)

---

## 4. Border radius

| Token | Value | Used for |
|---|---|---|
| xs | 4px | Checkboxes, small tags |
| sm | 8px | Inputs, small buttons |
| md | 12px | Cards, item thumbnails, modals |
| lg | 20px | Larger panels, the canvas frame |
| pill | full | Primary buttons, filter chips, category tags |

---

## 5. Borders & dividers

- **Card borders:** 1px, blush-tinted (`#ECC3CB`) — soft edge definition, not a strong outline
- **Dividers:** 1px, low-contrast ash tone (`rgba(107,101,88,0.18)`) — separates list rows/sections
- **Principle:** prefer shadow + spacing to separate elements before reaching for a visible border, to keep the pastel feel soft rather than boxy

---

## 6. Elevation & shadows

All shadows use a warm cocoa tint (`rgba(139,107,74, α)`), never pure black.

| Level | Shadow | Used for |
|---|---|---|
| 0 | none | Flat elements, page background |
| 1 | `0 1px 3px rgba(139,107,74,0.15)` | Resting cards (closet items, saved outfits) |
| 2 | `0 4px 14px rgba(139,107,74,0.20)` | Hover states, dropdowns, open menus |
| 3 | `0 12px 32px rgba(139,107,74,0.28)` | Modals, the floating canvas toolbar |

---

## 7. Interactive states

Applies to buttons, cards, and any clickable/draggable element.

| State | Treatment |
|---|---|
| Default | Base color, resting shadow (Level 1 if applicable) |
| Hover | Background deepens slightly, shadow steps up to Level 2 |
| Focus | Visible 3px Petal-pink focus ring, offset from the element — critical given how many icon-only buttons and drag targets the canvas has |
| Active/pressed | Background deepens further, shadow drops to none, slight scale-down (0.97) |
| Disabled | Desaturated/low-contrast version of the color, no shadow, no hover/focus behavior |

---

## 8. Core UI principles

Ground rules for staying distinctive and avoiding generic "AI-app" defaults, applied specifically to this project.

**Subject & audience.** This is a personal digital wardrobe and outfit-styling tool. The audience is one person (you), organizing your own clothes and playing with combinations for fun. The primary job of the UI is to make browsing your closet and composing outfits feel tactile and quick — not to convert or explain the product to a stranger, since there's no landing page.

**Hero moments.** The most characteristic thing in this app's world is the outfit canvas itself — actual clothing images arranged together. The Home screen's hero is the greeting + a glimpse of recent items, not a stat or a gradient card. The canvas screen's hero is the canvas — everything else (toolbar, item picker) stays quiet around it.

**Typography discipline.** Two structural families (Quicksand, Nunito) plus one personality family (Caveat) — no more added. Avoid accenting a single word in a headline with italics/bold/color; if a headline needs emphasis, the whole line carries the tone (the Caveat treatment already does this). Avoid all-caps for labels and buttons — the palette and script accent already carry the personality, so labels stay in normal sentence case rather than leaning on tracked-out capitals as a generic intensity boost.

**Structural devices mean something.** Borders on item cards and dividers between categories exist to group actual wardrobe sections (Tops vs. Bottoms), not as decoration repeated everywhere. Don't add numbered markers (01/02/03) anywhere in the UI — nothing in this app is a sequence or timeline.

**Motion.** Reserve motion for responses to direct actions: dragging an item on the canvas, confirming a save, undoing an edit. Avoid generic entrance animations (fade-and-slide-up on every card, hover-lift on everything) — the app has no scrolling marketing sections to animate into view, so this shouldn't come up much, but the same restraint applies to any future list/gallery views.

**Copy voice.** Buttons say exactly what they do ("Add item," "Save outfit," not "Submit"). The word used for an action stays the same throughout its flow — if a button says "Save," the resulting confirmation says "Saved," not "Success." Empty states (an empty Closet category, no saved outfits yet) are invitations to act ("Add your first top" rather than a flat "No items"). Errors (e.g., background removal failing) state plainly what happened and what to do next, in the app's own voice — never an apology.

**Restraint.** The palette and Caveat script are the one bold, memorable choice in this design — everything else (spacing, radii, shadows, structural type) stays disciplined and quiet around them so that choice doesn't get diluted.

## 9. Open items
- App name still TBD
- Icon/illustration style (hand-drawn vs. clean line icons) not yet decided
- Dark mode: not yet addressed
- Whether to keep exploring the earlier muted Rosewood/Berry palette as an alternate direction, or treat this pastel palette as final