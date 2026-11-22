# MarvicSpringville Product Strategy

## Product direction

MarvicSpringville is a **Health Navigation Platform**. It helps people make better health decisions and determine what to do next, moving from **Confusion → Understanding → Action**. It is a health navigation business delivered through a website—not simply a website that publishes health content.

**Mission:** “Helping people move from confusion to clarity in their health and wellbeing through trusted guidance, practical tools, and structured next steps.”

**Positioning:** “Turning confusing health information into practical, doctor-guided action plans.”

**Product promise:** Help people take the next right step in their health journey.

**Primary outcome:** A visitor gains understanding and leaves with an appropriate next step, useful tool, or preparation resource—not information alone.

The business has two mutually reinforcing engines:

1. **Discovery** attracts people through useful, searchable, shareable content and builds trust.
2. **Transformation** helps those people navigate a situation with structured guidance and action plans.

Content is a core acquisition, trust, education, retention, and revenue asset. It is not the final product by itself. The differentiator is the bridge from content into practical action.

Use “doctor-guided” or “doctor-reviewed” as a public claim only for plans whose specific published version has actually been reviewed by a qualified doctor, with the reviewer and review date shown. Otherwise use “trusted health guidance” and describe the review process accurately.

The medical founder contributes clinical expertise, editorial judgment, and credibility; the technology founder contributes the product, tools, and accessible digital experience. The founders support the service behind the scenes and through appropriate bylines/reviewer credentials. Neither should be presented as a competing destination or ask visitors to choose a person.

### Founder positioning

The brand promise belongs to MarvicSpringville, and the user’s health need stays in the foreground. Name a founder when it improves trust in context—for example, a verified medical reviewer credit, a practitioner insight, the book’s author, or a concise About page. Do not organize homepage choices, primary navigation, or conversion funnels around founder identities. Technology expertise should be visible in a clear, reliable experience, not positioned as a separate user-facing service.

## 1. Product and information architecture

Organize the experience around two engines and the visitor's need:

### Engine 1: Discovery

- **Learn:** search-led explainers and educational articles answering specific questions.
- **Stories:** human-centered, permissioned diagnosis journeys, hope stories, practitioner perspectives, and book-related stories.
- **Topics:** browse discovery content by health situation, question, or life context.
- **Email:** optional subscription to helpful new guidance and resources.
- **Book:** *Beyond The Diagnosis* and related content, excerpts, and purchase links.

Discovery pages must have a deliberate bridge to a relevant pathway or action plan. Their success is not only ranking, clicks, or time on page; it is whether they help the visitor progress.

### Engine 2: Transformation

- **Choose a situation:** new diagnosis; improving health; supporting someone; a specific health concern.
- **Explore a pathway:** understand the situation, orient to options, prepare for a conversation, and identify an appropriate next step.
- **Use an action plan:** a structured, practical framework that turns guidance into manageable actions.
- **Use supporting resources:** checklists, appointment questions, preparation guides, progress frameworks, and printable/downloadable tools.
- **Return and continue:** revisit a saved or emailed plan, continue a self-directed sequence, or access the next resource.

### Pathway and action-plan structure

Keep the experience consistent so users always know where they are and what to do next:

- **Start here:** who this is for, what it can help with, and what it cannot do.
- **Understand:** concise, reviewed explanation with definitions, sources, and relevant discovery articles.
- **Decide and prepare:** structured considerations and questions for a qualified healthcare professional.
- **Act:** prioritized, practical steps that are safe, specific, and appropriate to the plan’s reviewed scope.
- **Use a tool:** checklist, worksheet, appointment-preparation resource, or progress framework.
- **Continue:** related plan sections, relevant articles, and a clear point to return.
- **Trust:** author, medical reviewer where applicable, credentials only when verified, sources, review date, version, and limitations.

An action plan is educational and supportive, not a personalized diagnosis, prescription, substitute for a clinician, or guarantee of outcomes. Do not publish clinical instructions, emergency guidance, contact details, credentials, or claims until validated for the intended audience and jurisdiction.

## 2. Target sitemap

```text
/
├── /guidance
│   ├── /guidance/new-diagnosis
│   ├── /guidance/weight-management
│   ├── /guidance/healthy-living
│   ├── /guidance/womens-health
│   ├── /guidance/preventive-health
│   └── /guidance/caregiver-support
├── /action-plans
│   ├── /action-plans/hiv-first-30-days
│   ├── /action-plans/hypertension-starter
│   ├── /action-plans/diabetes-starter
│   ├── /action-plans/healthy-living
│   └── /action-plans/weight-management-kickoff
├── /learn
│   ├── /learn/topics/:topic
│   └── /learn/:slug
├── /stories
│   └── /stories/:slug
├── /resources
│   └── /resources/:slug
├── /book/beyond-the-diagnosis
├── /about/editorial-standards
├── /about
├── /contact
├── /subscribe
├── /privacy
├── /medical-disclaimer
└── /accessibility
```

### Navigation and homepage principle

**Primary navigation:** Guidance · Action Plans · Learn · Stories · Resources · About

The homepage’s main organizing principle should be **health situations**, not content categories. Visitors often arrive with a concern and need a route into help. Keep **Learn** and **Stories** prominent in navigation and discovery modules, and make the homepage useful to both direct and search-driven arrivals. Do not force every visitor through the homepage: articles and stories are independent landing pages with strong in-context routes into transformation.

Use one persistent primary action, **Find my next step**, linking to a short situation chooser or guidance index. Do not require an account or email signup to access core guidance or MVP action-plan content.

### Migration note

The current Angular app still has `/` as a “Choose Your Journey” gateway and separate `/dr-maryann` and `/victor` experiences. Treat this sitemap as the target architecture, not as routes that already exist. Preserve relevant old article and book URLs with useful redirects or canonical mappings; do not send every legacy URL to the new homepage.

## 3. Homepage layout and entry experience

The homepage should be organized around **health situations**, while showcasing content as the discovery engine. This is stronger than organizing around formats (“articles,” “videos,” “books”) because the visitor’s problem is the primary intent. Content categories remain easy to find in navigation and featured modules. Search visitors may land directly on an article or story, so every content template must also deliver a route to action.

1. **Header:** MarvicSpringville wordmark; Guidance, Action Plans, Learn, Stories, Resources, About; a visible “Find my next step” action. No founder-choice navigation.
2. **Hero:** **“What are you dealing with today?”** Supporting line: “Trusted health guidance to help you understand what’s happening and take the next right step.” Primary CTA: **Find my next step**. Secondary link: **Explore health articles**.
   - Pair with a warm, professional medical image that suggests a supportive conversation, not an emergency or a specific diagnosis.
   - Use approved author photography in context (reviewer/about) and the approved book cover in the book feature, not as the universal hero.
3. **Situation chooser:** **I’ve just been diagnosed**, **I want to improve my health**, **I’m supporting someone**, **I have a specific health concern**. Route without requiring disclosure.
4. **Featured action plans:** show a small number of genuinely complete and reviewed plans, with clear audience, expected effort, format, and price/free status. Do not list unfinished or unreviewed plans as available.
5. **Discovery content:** a small, editorially selected mix of useful explainers and human stories, each labeled by topic and linked to its related pathway/action plan. This signals that the platform publishes useful content without making a feed the product.
6. **How navigation works:** **Confusion → Understanding → Action**, explained through a simple example.
7. **Featured practical resource:** preview one checklist or preparation guide. Explain what it helps with and whether it is free.
8. **Trust:** explain editorial and medical review, sources, scope, and review dates. Show names and qualifications only when confirmed.
9. **Book:** feature *Beyond The Diagnosis* as an optional, contextually useful resource with the approved cover and verified purchase details.
10. **Email invitation:** offer practical updates and let visitors choose broad interests with explicit consent and easy unsubscribe.
11. **Footer:** guidance, plans, Learn, Stories, resources, book, about/contact, privacy, medical disclaimer, accessibility, and copyright.

### Trust cues and visual direction

Use professional medical photography intentionally: one human, approachable image above the fold; relevant health photography within pathways and stories; author photography beside verified biography or review information; the approved *Beyond The Diagnosis* cover only in book-related contexts. Use approved assets with accurate alt text and cropping. Do not present stock subjects as the founders or clinicians.

Use generous whitespace, readable type, a restrained warm-neutral palette with a healthcare accent, and clear action styling. Avoid a magazine feed as the hero, founder portraits competing for attention, software dashboards, clinical stock clichés, decorative “feature” cards, autoplay, and unsupported trust badges.

## 4. User journeys

### Newly diagnosed

Search result or homepage → relevant explainer or “I’ve just been diagnosed” → HIV, hypertension, or diabetes guidance → relevant reviewed action plan → preparation checklist and questions for a qualified clinician → user-chosen next step → optional return reminder or email.

Lead with reassurance and useful information, not a sales offer or a long intake form. Show appropriate urgent-care guidance only after local clinical review. Keep the pathway accessible without account creation.

### Better health or prevention

Search result or homepage → relevant explainer or “I want to improve my health” → prevention, healthy living, or weight-management pathway → appropriate starter plan → manageable action and progress reflection → relevant resource → optional email series.

Avoid shame-based messaging, guaranteed outcomes, and implying a self-assessment can replace care.

### Caregiver

Search result or homepage → “I’m supporting someone” → caregiver pathway → guidance on preparing for conversations and organizing support → printable checklist → relevant topic pathway or action plan → optional caregiver-focused email.

Make it clear that the resource supports the caregiver and does not authorize them to make decisions on another person’s behalf.

### Women’s health concern

Homepage → “I have a specific concern” → women’s health topic chooser → reviewed explainer with scope and appropriate support options → question prompt/checklist → related resource.

Avoid collecting intimate details in a general-purpose quiz or subscription form. Any symptom or triage functionality would require separate clinical, privacy, and safety design and is outside this MVP.

### Book discovery

Relevant pathway or article → contextual *Beyond The Diagnosis* feature → book detail with accurate cover, author, summary, format, and purchase choices → return link to the related guidance.

The book should deepen a useful journey, not interrupt a visitor seeking help.

## 5. Action Plan product model

Action Plans are the leading transformation product hypothesis: structured, topic-specific experiences that connect understanding to doable next steps. Start as guided, reviewed digital plans with printable companion resources. Validate completion, usefulness, safety, and willingness to pay before investing in accounts, personalization, or complex software.

### Shared plan structure

1. **Fit and scope:** who it is for, what it covers, expected time/effort, and when to seek individualized or urgent care (only with approved local guidance).
2. **Orient:** brief context and links to the most useful discovery articles.
3. **Prepare:** a checklist, questions to ask a qualified professional, and a place for the user to privately note questions.
4. **Next steps:** clear, sequenced actions within the approved educational scope; distinguish “discuss with your clinician” from general self-management suggestions.
5. **Track and reflect:** optional non-clinical progress prompts; no diagnosis, medication, or risk scoring.
6. **Continue:** next section, relevant resource, user-controlled reminder, or support route.
7. **Trust record:** author/reviewer, sources, version, review date, limitations, and feedback/correction route.

The initial digital versions should not require an account or collect sensitive health details. Provide accessible mobile pages and printable downloads; let users keep personal notes locally or on paper.

| Action Plan | Users and desired outcome | MVP version / structure | Monetization opportunity |
|---|---|---|---|
| **HIV First 30 Days Action Plan** | People newly diagnosed with HIV who need orientation, a way to prepare for care conversations, and help organizing questions and support. Aim: feel less overwhelmed and know what to discuss and where to continue. | A compassionate “start here”; plain-language orientation; preparation checklist; questions for the care team; support and stigma-sensitive resource directory only if locally verified; optional private reflection sheet. The “30 days” is a planning frame, not a clinical timeline or treatment protocol. | Begin free to establish trust and test utility. Later offer a paid, expanded workbook or facilitated education session only if it adds meaningful value; keep essential guidance free. |
| **Hypertension Starter Plan** | People recently told they have hypertension or seeking to understand a care conversation. Aim: understand key terms, prepare questions, and organize an agreed follow-up conversation with their clinician. | Plain-language explainer; clinician-question sheet; appointment preparation; optional general habit-reflection worksheet; links to reviewed content. No medication changes, treatment targets, or monitoring instructions without explicit clinical approval. | Free starter version; possible paid print-friendly organizer or workshop add-on after validation. Do not monetize medication or device recommendations without rigorous conflict review. |
| **Diabetes Starter Plan** | People newly diagnosed with diabetes who want to orient themselves and prepare for personalized education and care. Aim: understand the care team and identify questions for the next appointment. | Diagnosis orientation; terms and questions guide; appointment preparation checklist; general resource map; links to reviewed explainers. Clearly state that diabetes type and individual care differ; no treatment or diet prescription. | Free initial version; later paid companion workbook/course or expert-led workshop if reviewed and differentiated from routine clinical care. |
| **Healthy Living Action Plan** | People who want to improve everyday wellbeing without a specific diagnosis. Aim: choose a realistic, personally relevant first step and reflect on progress without shame. | Short self-reflection (non-diagnostic); choose one focus; small-step planning worksheet; barrier/support prompts; weekly reflection; links to relevant explainers. | Free entry tool to build engagement and newsletter opt-ins by consent; later paid guided course or workshop if outcomes and demand are validated. |
| **Weight Management Kickoff Plan** | People seeking practical, respectful support around weight management. Aim: identify questions, preferences, and appropriate professional support, and choose a sustainable next step. | Non-stigmatizing orientation; goals/preferences reflection; clinician questions; supportive environment and habit reflection; resource checklist. No weight-loss promise, restrictive diet prescription, or automated medical eligibility decision. | Free introductory plan; later paid workbook or professionally facilitated program. Sponsorship and product placement carry high trust/conflict risks and should not be an early revenue source. |

### Action Plan MVP sequencing

Do not launch five thin plans simultaneously. First prototype one plan with strong demand, reviewer capacity, and operational readiness; test comprehension, completion, usefulness, safety, and return intent. HIV, hypertension, and diabetes have distinct clinical and stigma considerations, so each requires its own qualified review. Then release the next plan only when its content, scope, and support links are ready. Keep the four other concepts as a product backlog, not public promises.

Potential MVP signals: plan start-to-finish rate; completion of a self-selected next step (without collecting what the step was); checklist/resource use; clarity/helpfulness rating; repeat use; and user-reported confidence preparing for a professional conversation. Do not claim improved clinical outcomes based on these product metrics.

## 6. Conversion funnels

### Search-to-action funnel

**Search/social/referral → discovery article or story → relevant guidance → action plan → checklist/resource → optional consent-based email or return visit**

Every discovery page should include:

- A useful answer early, so the content fulfills the search intent.
- A contextual **“What to do next”** link near the point where a reader needs it.
- One related pathway/action plan, not a generic list of unrelated CTAs.
- A practical resource where available.
- Trust details appropriate to the content: author, medical reviewer where applicable, sources, date, and scope.

Do not use intrusive pop-ups or force a signup to see the action. Measure progression from article to relevant guidance/plan and subsequent helpfulness, not only pageviews or exit rate.

### Situation-to-plan funnel

**Homepage or navigation → situation → pathway → action plan → complete a useful step → return/continue**

Measure situation selection, plan starts and completions, resource use, voluntary helpfulness/confidence feedback, return visits, and cost/revenue per completed plan where applicable. Treat a useful next step as the primary conversion—not a purchase or email address.

### Resource funnel

**Article/pathway/action plan → contextually relevant resource preview → use/download → optional, separate email invitation**

Keep the resource available without an email gate in the initial MVP. If a gated version is tested later, state exactly what data is collected and why, obtain consent, and provide a non-email alternative.

### Email funnel

**Relevant page → clear value proposition → interest choice → explicit consent → confirmation → useful, paced follow-up → easy unsubscribe**

Never infer a subscriber’s condition from page visits or use sensitive health interests for ad targeting. Avoid condition-specific email subject lines unless the user explicitly selected that interest and the privacy design has been reviewed.

### Book funnel

**Relevant article/story/pathway → contextual book feature → book detail → retailer/purchase action → return to guidance or plan**

Track outbound purchase clicks where permitted. Do not put an affiliate or purchase link ahead of free safety-relevant information.

### Future corporate funnel

**Corporate wellness page → audience/program overview → inquiry → scoped proposal**

Keep employer reporting aggregated. Do not expose individual health responses or pathway activity to an employer.

## 7. Content strategy

### Editorial principles

- Write for the visitor’s question and next decision, in plain language and without blame.
- Separate general education from diagnosis, treatment recommendations, and individual medical care.
- Put the practical answer early; use short sections, definitions, summaries, and printable checklists.
- Attribute authorship and medical review separately. Show qualifications and review dates accurately.
- Link to reliable, relevant sources; maintain a review/update schedule and a visible correction/contact route.
- Make uncertainty and limits clear. Avoid cure claims, unsupported statistics, fear-based hooks, and promises of clinical outcomes.
- Ensure images and stories are consented, representative, and not identifiable without permission.

### Three content categories

| Category | Role and objective | Formats and success signals | Monetization potential |
|---|---|---|---|
| **1. Discovery content** | Reach people with a question, answer it clearly, earn trust, and introduce the next relevant decision. Supports SEO, organic reach, sharing, newsletter growth, brand awareness, and future ad inventory. | SEO articles, explainers, educational posts, practitioner insights, search-led FAQs, topic hubs. Measure qualified organic visits, engagement with the relevant guidance CTA, assisted plan starts, email consent, returning users, and freshness/accuracy. | Indirectly drives books and action plans; can support advertising only at sufficient scale and with careful placement. Affiliate links, if any, must be relevant, disclosed, and independently reviewed. |
| **2. Story content** | Make health experiences human, reduce isolation, add context, and build emotional trust. It should illuminate rather than promise outcomes or stand in for clinical evidence. | Hope stories, diagnosis journeys, personal experiences, practitioner perspectives, book-related stories/excerpts. Measure meaningful reads, shares, trust feedback, and click-through to relevant pathways. | Book discovery/sales, event or workshop interest, and sponsorship only with strong editorial independence. Do not exploit vulnerability or sell access to identifiable stories. |
| **3. Guided content** | Convert understanding into practical action. This is the transformation layer and the platform’s core differentiation. | Step-by-step plans, checklists, appointment questions, preparation guides, next-step resources, reflection/progress frameworks. Measure plan completion, useful-step completion, resource use, return/continuation, and user-reported clarity. | Free entry versions build trust and demand; paid expanded plans/workbooks, courses, and workshops can monetize added structure, support, or facilitation. Keep essential and safety-relevant information accessible. |

### Content-to-action publishing standard

For each article or story, define before publishing: target question/audience; content category; reviewer and source requirements; the situation/pathway it serves; one primary next-step CTA; the related plan/resource; and a review/update date. The intended relationship is **Search Result → Article/Story → Guidance → Action Plan → Resource → Return Visit**, not article → exit.

Not every story needs to sell a plan. The CTA must fit the reader’s context and be useful even when the visitor does not buy or subscribe. Use internal links both ways: plans cite their supporting articles, and articles point to the relevant plan.

Prioritize launch topics by search demand, user need, medical-review capacity, and operational readiness. Publish fewer strong, connected clusters rather than many thin pages. HIV content needs particular privacy and stigma sensitivity. Any local service or urgent-care information must be verified for the target geography and kept current.

## 8. Revenue model and priority

Protect trust: core orientation and safety-relevant information stay free. Monetize depth, convenience, learning, and facilitation—not fear, sensitive data, or access to essential next steps.

| Priority | Revenue stream | Recommendation |
|---|---|---|
| **1 — Near term** | **Book sales** | The clearest existing product fit. Use contextual discovery, transparent details, and verified purchase options. Treat book revenue as a useful starting stream, not the whole business model. |
| **2 — Validate early** | **Action Plans and practical guides** | Test a free core plan plus a paid expanded workbook/print edition or convenience bundle. Charge only for added organization, depth, or format—not the basic safe next step. Validate willingness to pay and completion before producing a large catalog. |
| **3 — Validate after demand** | **Workshops** | Facilitated sessions can add human support and generate revenue before building a full course platform. Scope, facilitator qualifications, audience, and clinical boundaries must be explicit. |
| **4 — Scale after repeatable outcomes** | **Courses** | Turn proven, reviewed plan sequences into structured learning. Require clear learning objectives, accessibility, learner support, and no claim that a course substitutes for care. |
| **5 — Future B2B** | **Corporate wellness** | Potentially larger contracts, but requires sales capacity and privacy-first program design. Sell education/workshops, not employee health data. Report only appropriately aggregated results. |
| **6 — Opportunistic, not foundational** | **Sponsorships** | Accept only transparent, topic-relevant partners with editorial separation and conflict review. No sponsor influence over clinical recommendations or sensitive-health targeting. |
| **7 — Defer until traffic and trust justify it** | **AdSense/display advertising** | Can monetize high-volume discovery content but typically needs substantial traffic and may harm trust, accessibility, speed, and user focus. Avoid ads on action plans or sensitive diagnosis journeys; never allow health-based retargeting. |
| **8 — Defer** | **Community** | Potential retention and peer support, but requires moderation, safeguarding, privacy, and clear boundaries. Do not launch an unmoderated health community as a quick revenue feature. |

**Suggested sequence:** book and a useful free action-plan prototype → test paid practical guides → run a small workshop → build courses only from proven content → explore corporate wellness. Keep sponsorship and advertising optional and subordinate to trust; community is a product investment, not an MVP monetization tactic.

Do not build user accounts, subscriptions, commerce infrastructure, or gated downloads until a validated user need and appropriate consent/data handling justify them. Never sell health data or target ads using inferred diagnoses.

## 9. Wireframe recommendations

### Homepage desktop

```text
┌──────────────────────────────────────────────────────────────┐
│ MarvicSpringville Guidance Plans Learn Stories Resources     │
│                                      [Find my next step]    │
├──────────────────────────────────────────────────────────────┤
│ What are you dealing with today?     │ Warm medical photo   │
│ Confusion → Understanding → Action    │ (supportive, human)  │
│ [Find my next step] [Explore articles]│                      │
├──────────────────────────────────────────────────────────────┤
│ I’ve just been diagnosed | Improve health | Support someone │
├──────────────────────────────────────────────────────────────┤
│ Start with a situation or concern                           │
├──────────────────────────────────────────────────────────────┤
│ Featured action plans (only ready/reviewed plans)            │
├──────────────────────────────────────────────────────────────┤
│ Discovery: helpful explainers and human stories              │
│ Each leads to relevant guidance or a next step                │
├──────────────────────────────────────────────────────────────┤
│ A practical resource             │ How guidance is reviewed  │
├──────────────────────────────────────────────────────────────┤
│ Beyond The Diagnosis book feature (approved cover)            │
├──────────────────────────────────────────────────────────────┤
│ Optional email invitation                                    │
├──────────────────────────────────────────────────────────────┤
│ Guidance | Resources | About | Privacy | Disclaimer | Contact│
└──────────────────────────────────────────────────────────────┘
```

### Mobile behavior

Use a compact accessible menu and stack the hero copy before the image if that best preserves the CTA. Keep the primary action visible without an oversized image; make topic choices easy to scan and tap. Use one column, short labels, 44px minimum touch targets, readable text, visible focus, and no horizontal carousels required for discovery. Keep downloads usable on mobile and clearly label file type/size.

### Pathway page

Start with topic, plain-language promise, reviewer/date, and one “Start here” action. Follow with a short summary, step-by-step sections, clinician questions, relevant tool/download, related topics, support options, and visible disclaimer/source links. Keep navigation and progress orientation simple; do not make a user complete an assessment to see the guidance.

## 10. MVP versus future scope

### MVP — build and validate

- One unified, responsive homepage and primary navigation.
- Situation chooser and pathway index.
- One complete, reviewed flagship Action Plan (choose topic based on user need, review capacity, and operational readiness); keep other proposed plans in backlog until ready.
- A small, connected discovery cluster: useful search-led explainers and at least one permissioned story, each connected to the appropriate guidance/plan.
- Reusable article, story, pathway, action-plan, and resource templates with author, reviewer where applicable, review date, sources, scope, and disclaimer.
- Stage content for HIV, hypertension, diabetes, weight management, women’s health, prevention, healthy lifestyle, and caregiver support according to reviewer capacity; do not imply all topics have complete plans at launch.
- Simple non-diagnostic preparation tools; no symptom triage or risk scoring.
- Accessible downloads with a clear version/review date; core guidance is not email-gated.
- *Beyond The Diagnosis* detail/integration using the final approved cover and verified purchase details.
- Email signup with explicit consent, confirmation, unsubscribe, data minimization, and documented retention; if these are not ready, show no collection form.
- Essential privacy, accessibility, medical-scope, and contact pages.
- Basic privacy-respecting analytics for navigation and useful actions; do not collect health details in analytics.
- Mobile, keyboard, screen-reader, and reduced-motion review.

### Future — only after MVP validation

- More pathways, translations, and locally verified service directories.
- Adaptive/interactive assessments only after clinical governance, safety review, and privacy impact review.
- User accounts, saved pathways, and private libraries only if there is a clear user need and a robust data-protection plan.
- Courses, community, live events, and peer support with moderation, safeguarding, and clear boundaries.
- Corporate wellness offerings with privacy-preserving aggregate reporting.
- Search enhancements and recommendations that do not infer or expose sensitive health status.
- Appointment booking or professional referral only after service operations and regulatory requirements are confirmed.

### MVP success measures

Measure both engines and the connection between them:

- **Discovery:** qualified organic traffic, query/content fit, article-to-guidance click-through, story engagement/sharing, email consent, and return visits.
- **Transformation:** situation-to-plan starts, plan completion, resource use, voluntary clarity/helpfulness feedback, user-reported confidence preparing for a professional conversation, and repeat/continuation visits.
- **System quality:** review freshness, broken/expired links, accessibility, mobile performance, email consent/unsubscribe health, privacy incidents, and plan support burden.

Use privacy-respecting analytics and do not collect health details or infer diagnoses. Do not optimize only for pageviews, time-on-site, account creation, or purchases, and do not claim clinical outcomes from engagement metrics.

## Why MarvicSpringville—and why return?

**Why choose MarvicSpringville instead of simply searching Google?** Search can surface information; MarvicSpringville should connect trustworthy, reviewed content to a coherent pathway and a practical action plan—so a person can understand what they have read, prepare questions, and identify an appropriate next step. Where a plan has actually received doctor review, make that review visible. The differentiator is the quality of that navigation and the bridge from discovery to action, not the volume of articles.

**What makes a visitor return repeatedly?** The platform helps them continue a health journey: a clear next section in a plan, useful resources, new relevant explainers, optional user-controlled reminders, and content that stays reviewed and connected to their situation. Returning should be valuable, never driven by fear, streak pressure, or collection of sensitive health data.

## Implementation note

This is the product target, not a statement that these features are currently live. The existing app contains a dual-founder gateway, founder-specific pages, sample content, and a newsletter placeholder that does not collect email. Migrate in small, reviewable steps, preserve relevant links, and clearly label any sample or unavailable content until replaced with approved material.
