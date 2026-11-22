# MarvicSpringville design system

## Creative direction

MarvicSpringville is one trusted digital health guidance platform. Design for people who need clarity and a practical next step, not for visitors choosing between founders. Communicate calm, medical credibility, clarity, and action without looking like a personal blog, media publication, generic content platform, or software company. Use warm human photography, restrained color, clear hierarchy, and evidence-aware content. Do not imply clinical care, credentials, or outcomes that have not been verified.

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
| Legacy Maryann | `#526E5F` | Existing founder page only |
| Legacy Maryann deep | `#344D40` | Existing founder page only |
| Legacy Maryann wash | `#E8EEE8` | Existing founder page only |
| Legacy Victor | `#795B72` | Existing founder page only |
| Legacy Victor deep | `#513E4D` | Existing founder page only |
| Legacy Victor wash | `#F0E9EF` | Existing founder page only |

Use warm neutrals as the unified platform base and a restrained healthcare accent. The Maryann and Victor colors below are retained for the existing founder pages during migration only; do not use them to create separate destinations in the new experience. Keep body text at accessible contrast; never use pale wash colors for text on white.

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

## Homepage

1. **Unified navigation:** MarvicSpringville wordmark, Guidance, Learn, Tools & resources, The book, About, and one primary “Find my next step” action.
2. **Hero:** “What are you dealing with today?” plus a concise health-guidance promise and a single dominant action. Use one approachable, professional medical image rather than competing founder panels.
3. **Situation chooser:** newly diagnosed, improving health, supporting someone, or a specific concern.
4. **Pathway discovery:** clear topic links that make the initial content available without an account.
5. **What to expect:** a simple understand → prepare → next step explanation.
6. **Trust and utility:** a featured tool/resource and a transparent medical-review cue.
7. **Book:** feature *Beyond The Diagnosis* as an optional, contextually useful resource.
8. **Email and footer:** optional consent-based signup; pathways, resources, privacy, medical disclaimer, accessibility, and contact.

Prioritize the visitor’s need and next action, not founder biographies or a feed of recent posts. Avoid autoplay, modal newsletter prompts, and gated core guidance.

### Image direction

Use approved professional medical photography to convey a supportive, human interaction. Use health-related photos in relevant pathway contexts, author photography alongside verified biography or review information, and the approved *Beyond The Diagnosis* cover only in book-related placements. Do not imply stock subjects are founders or clinicians. Avoid stock stethoscopes, hospital corridors, staged distress, and generic wellness clichés. Provide accurate alt text and purposeful crops.

## Unified health experience

- **Visual language:** warm paper and neutral tones with a restrained healthcare accent; calm and credible rather than clinical or decorative.
- **Pathways:** situation-led entry points and consistent page structure: understand, prepare, take a next step, use a practical resource, and find appropriate support.
- **Learning:** readable articles with clear topic, author, medical reviewer where applicable, review date, sources, and scope.
- **Tools:** simple, non-diagnostic preparation and reflection tools. Do not present assessments as diagnosis, triage, or treatment advice.
- **Book:** accurate cover, title, author, format, and purchase details; make it supportive rather than a prerequisite for guidance.
- **Trust:** publish credentials, scope, sources, and service availability only after verification. Do not make clinical outcome claims or imply individualized care.

### Editorial articles

Article previews link to standalone, shareable routes such as `/learn/:slug`. Article pages use a clear title, topic, byline, medical reviewer where applicable, review date, sources, readable long-form copy, and related pathways. Include a visible general-information disclaimer for medical topics. Sample articles are prototypes, not clinical advice or claims attributed to named authors.

## Shared component library

- `PathwayCard`: a health situation or topic with a plain-language promise and a generous hit target.
- `PathwayHero`: topic, what the visitor can expect, and one next action.
- `FeaturedContent`: one high-priority item, with cover art, title, author, summary, and one next action.
- `ContentCard`: compact article/resource metadata; avoid using it for every section.
- `NewsletterSignup`: value proposition, optional topic preferences, explicit consent, loading, confirmation, error, and unsubscribe behavior when connected.
- `CTASection`: contextual action with one primary choice and optional low-emphasis alternative.
- `SiteHeader`: persistent platform identity with clear route context and no founder-choice navigation.

## Motion

Keep motion short and useful: 160–240ms for control feedback, 300–500ms for larger transitions. Use simple underline/arrow feedback and subtle image transitions. Avoid scroll-jacking, parallax that harms reading, count-up effects, and animation that delays content. Respect reduced-motion settings by removing transforms and non-essential entrance effects.

The current Angular implementation uses the existing GSAP dependency for one-time ScrollTrigger reveals and a restrained pointer parallax on hero artwork. Use GSAP contexts and revert them on destroy; skip these effects when reduced motion is requested. Keep simple hover and focus feedback in CSS rather than adding GSAP timelines for controls.

## Mobile-first behavior

- Design first for a 360px viewport. Use a single-column homepage and pathway flow, with the visitor’s need and primary action visible before supporting content.
- Keep main actions full-width when stacked; target at least 44px touch height.
- Use a compact menu with clear section context, a close-on-navigation behavior, and no hover-only functionality.
- Keep article text readable, images cropped intentionally, and media controls accessible without horizontal scrolling.
- Test 320px, 360px, 768px, and desktop widths; test keyboard navigation and 200% zoom.

## Tailwind usage

Use semantic utilities such as `bg-paper`, `text-ink`, `text-maryann`, `text-victor`, `font-display`, `font-sans`, `max-w-reading`, and `py-section-md`. Keep brand-specific theme values in CSS variables/classes rather than scattering hex values in templates. Use SCSS for component-specific complex art and interaction states; use Tailwind for layout, spacing, and simple responsive composition. Avoid introducing a second design system through default DaisyUI components.

Do not install Tailwind plugins speculatively: add Typography when rich article bodies are implemented, Forms when a real newsletter form is connected, or Container Queries when a component must respond to its own container size rather than the viewport.

## Current implementation mapping

The current Phase 1 gateway and brand landing pages still implement the previous two-founder direction. Existing shared components are under `src/app/shared/components/`; reuse suitable pieces during migration, but redesign their content around pathways and user needs. Confirm that images in `public/images/` are approved and correctly identified before using them as medical or author photography. Replace illustrative imagery with licensed, approved photography and the final book cover where available.
