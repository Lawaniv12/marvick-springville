# MarvicSpringville design system

## Creative direction

MarvicSpringville is an editorial home for two people, not a generic wellness storefront. The parent brand is quiet and connective; each personal brand is expressive and recognizable on its own. Use restrained color, confident typography, real human presence, and a small number of meaningful actions. Do not fill empty content areas with decorative cards or invented claims.

## Design tokens

The CSS variables in `src/styles.scss` are the source of truth. Tailwind maps the same values in `tailwind.config.js`.

### Color

| Token | Value | Use |
|---|---|---|
| Ink | `#202A26` | Primary text |
| Soft ink | `#44524B` | Lead paragraphs |
| Muted text | `#68766F` | Supporting copy |
| Paper | `#F8F8F4` | Main canvas |
| Paper white | `#FFFEFA` | Quiet content surfaces |
| Dr. Maryann | `#526E5F` | Brand accent |
| Maryann deep | `#344D40` | High-contrast actions |
| Maryann wash | `#E8EEE8` | Soft brand surface |
| Victor | `#795B72` | Brand accent |
| Victor deep | `#513E4D` | High-contrast actions |
| Victor wash | `#F0E9EF` | Soft brand surface |

Use the brand colors as small, deliberate accents. The parent experience should combine both softly rather than creating a third competing palette. Keep body text at accessible contrast; never use the pale wash colors for text on white.

### Type

- Display: DM Serif Display, falling back to Georgia. Use for editorial headlines, book titles, and human, expressive moments.
- Interface/body: DM Sans, falling back to system sans. Use for navigation, paragraphs, labels, and controls.
- Scale: 12, 14, 16, 18, 24, 32, 48, 64, 80px. Use `clamp()` for responsive display sizes rather than many breakpoint-specific overrides.
- Body copy: 16–18px, 1.65–1.85 line height, and a reading width near 68 characters.
- Eyebrows and metadata: 11–12px, uppercase only when short, with restrained tracking.

### Spacing and layout

Use a 4px base rhythm: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128px. Page containers should cap around 1120px; article copy should cap around 68ch. Section padding should use `--space-section` and collapse naturally on small screens. Prefer whitespace and alignment over borders or extra cards.

### Component standards

- Use semantic headings in a single page hierarchy; provide visible focus styles and descriptive link names.
- Primary actions are solid, high-contrast, pill-shaped or softly rounded; secondary actions are text or quiet outlines.
- Surfaces use one subtle background, not stacked borders and shadows. Reserve elevation for interactive cards or selected content.
- A card is appropriate when it represents a distinct destination or content item. Use editorial rows and feature layouts for everything else.
- Keep focus, hover, active, loading, empty, and unavailable states explicit.
- Add `prefers-reduced-motion` handling to every non-essential animation.

## Parent homepage

1. **Quiet global navigation:** MarvicSpringville wordmark, the two names, and a compact account/library area.
2. **Gateway hero:** “Choose Your Journey” with a concise parent-platform statement. Pair it with a graphic composition that represents the two identities, not a generic lifestyle stock photo.
3. **Two destinations:** one large, distinct editorial panel per person. State each person's focus in plain language and make the entire panel a clear link.
4. **Parent introduction:** a short explanation of why the work is together, without repeating the hero copy.
5. **Newsletter:** explain what visitors will receive and let them select a brand interest when signup is wired. Do not collect an address until consent, storage, and confirmation behavior are implemented.
6. **Small parent footer:** two brand links, accessibility/contact, and account/library placeholders.

Prioritize the journey panels after the headline. Avoid an autoplay carousel, modal newsletter prompt, or long corporate mission statement.

### Image direction

Commission or capture warm, natural-light portraits with real context: Dr. Maryann in an approachable teaching/consultation environment; Victor in a creative or reflective setting. Use the same quality bar and image treatment, but distinct crops and art direction. Avoid stock stethoscopes, hospital corridors, generic meditation poses, and artificial “doctor” imagery. Until real images are available, use the restrained typographic compositions in the gateway and brand heroes; do not imply that the abstract monograms are portraits.

## Brand experiences

### Dr. Maryann Lawani

- **Visual language:** sage, mineral, and paper tones; calm but intellectually rigorous. Avoid clinical blue and wellness clichés.
- **Navigation:** About, Books, Articles, Resources, Consultations, plus a subtle link to Victor and shared account/library access.
- **Home layout:** portrait-led hero and a clear health-education promise; short biography/credentials; featured book; selected article; practical resource; consultation invitation.
- **Trust:** publish qualifications, scope, sources, and consultation boundaries only after they are supplied and verified. Do not make clinical outcomes claims in UI copy.

### Victor Lawani

- **Visual language:** muted plum, warm charcoal, and paper; more expressive contrast and creative imagery than the Maryann section.
- **Navigation:** About, Finding Your Edge, Books, Articles, Music, Resources, plus a subtle link to Dr. Maryann and shared account/library access.
- **Home layout:** distinctive editorial headline; portrait or creative-work image; short personal introduction; feature *Igniting Your Edge*; latest writing; a restrained music preview; resource link.
- Music should be opt-in and user-controlled. No autoplay.

### Editorial articles

Article previews link to standalone, shareable routes in the form `/{brand}/articles/{slug}`. Article pages use an immersive cover image, category/byline/read time, a navigable contents list on larger screens, long-form readable copy, inline images, pull quotes, and a related-brand return link. Medical-topic previews include a visible general-information disclaimer. Sample articles are editorial prototypes, not clinical advice or claims attributed to the named authors.

## Shared component library

- `BrandCard`: one parent-level destination, with clear identity, focus, topics, and a generous hit target.
- `BrandHero`: person-specific hero content, theme, action, and image/abstract fallback.
- `FeaturedContent`: one high-priority item, with cover art, title, author, summary, and one next action.
- `ContentCard`: compact article/resource/music metadata; avoid using it for every section.
- `NewsletterSignup`: value proposition, brand-interest choice, consent, loading, confirmation, and error states when connected.
- `CTASection`: contextual action with one primary choice and optional low-emphasis alternative.
- `SiteHeader` / `BrandHeader`: persistent parent identity with context-aware navigation, without forcing every brand into the same menu.

## Motion

Keep motion short and useful: 160–240ms for control feedback, 300–500ms for larger transitions. Use ease-out movement of 2–4px, gentle opacity/scale on the gateway artwork, and simple underline/arrow feedback. Avoid scroll-jacking, parallax that harms reading, count-up effects, and animation that delays content. Respect reduced-motion settings by removing transforms and non-essential entrance effects.

The current Angular implementation uses the existing GSAP dependency for one-time ScrollTrigger reveals and a restrained pointer parallax on hero artwork. Use GSAP contexts and revert them on destroy; skip these effects when reduced motion is requested. Keep simple hover and focus feedback in CSS rather than adding GSAP timelines for controls.

## Mobile-first behavior

- Design first for a 360px viewport. Use a single-column gateway and content flow, with the brand identity visible before supporting copy.
- Keep main actions full-width when stacked; target at least 44px touch height.
- Use a compact menu with clear brand context, a close-on-navigation behavior, and no hover-only functionality.
- Keep article text readable, images cropped intentionally, and media controls accessible without horizontal scrolling.
- Test 320px, 360px, 768px, and desktop widths; test keyboard navigation and 200% zoom.

## Tailwind usage

Use semantic utilities such as `bg-paper`, `text-ink`, `text-maryann`, `text-victor`, `font-display`, `font-sans`, `max-w-reading`, and `py-section-md`. Keep brand-specific theme values in CSS variables/classes rather than scattering hex values in templates. Use SCSS for component-specific complex art and interaction states; use Tailwind for layout, spacing, and simple responsive composition. Avoid introducing a second design system through default DaisyUI components.

Do not install Tailwind plugins speculatively: add Typography when rich article bodies are implemented, Forms when a real newsletter form is connected, or Container Queries when a component must respond to its own container size rather than the viewport.

## Current implementation mapping

The Phase 1 gateway and brand landing pages use these tokens and compositions. `BrandCard`, `BrandHero`, `FeaturedContent`, `ContentCard`, `NewsletterSignup`, and `CtaSection` are standalone Angular components under `src/app/shared/components/`. The gateway, brand landing pages, and editorial article reader are lazy-loaded routes. Local editorial photographs in `public/images/` are illustrative stock imagery (Unsplash), not AI-generated or portraits of Maryann or Victor; book sections pair editorial photography with an explicit note that it is not the final cover. Replace these with approved author portraits, publication covers, and licensed imagery when available.
