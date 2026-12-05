# MarvicSpringville

Angular 18 standalone application for MarvicSpringville, a Health Navigation Platform.

The implemented experience is organized around health situations and moves users from confusion to understanding and action.

## Routes

- `/` — situation-led health navigation homepage
- `/guidance` — health situation chooser
- `/action-plans` — Action Plan catalog
- `/action-plans/:slug` — individual Action Plan preview
- `/learn` — discovery articles and health insights
- `/learn/:slug` — article or insight detail preview
- `/stories` — discovery stories
- `/stories/:slug` — story detail preview
- `/resources` — practical resources
- `/book/beyond-the-diagnosis` — supporting book page
- `/about` — platform trust and positioning
- `/contact`, `/privacy`, `/medical-disclaimer` — essential information pages

Legacy `/dr-maryann` and `/victor` URLs redirect into unified guidance. The founder-specific pages remain in the source for migration compatibility but are not part of the primary experience.

## Development

```powershell
npm.cmd start
npm.cmd run build
npm.cmd test -- --watch=false
```

The project uses Angular CLI 18.2.21. Production build artifacts are written to `dist/`.
