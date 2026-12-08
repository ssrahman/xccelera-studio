# Xccelera Studio app

Xccelera Studio is a workspace where people and supervised AI agents pursue objectives inside projects. It is domain-agnostic: capabilities such as Research, Design and Software factories are activated per project and compose its navigation, agents, work types and quality gates.

This repo is Xccelera Studio's app, currently the Phase 4 interactive prototype: a Next.js front end with simulated data and no backend. The architecture (TypeScript control plane, Go policy and gateways, Python evaluators) is specified in the Phase 2 spec and not built yet. The house plugin (github.com/AgenticOps10x/house, turned on for the claude.ai account) supplies the shared rules, hooks and skills, so nothing of house is copied here.

## Layout

- `design/` is a copy of the design in Claude, written by the `design-pull` skill.
  `design/app/` is this repo's canvas. `design/sources.json` names it and the token file;
  `design/REQUESTS.md` lists what the build has asked of the design. There is no separate
  design system artifact yet, so `src/styles/tokens.css` was transcribed from the canvas
  Foundations page (see REQUESTS.md).
- `src/` holds the app: `data/` typed sample data, `state/` the store and simulator, `lib/` the
  hash router and composition logic, `components/` shell and UI primitives, `screens/` surfaces.
- `app/` is the Next.js entry; `scripts/build-preview.mjs` builds the single-file hosted preview.

## Rules for this product

- No PHP or Laravel anywhere, not even in docs. Languages are TypeScript, Go and Python.
- Never hardcode domain navigation: entries come only from capability manifests (`src/data/capabilities.ts`).
- Label anything simulated in the UI with `SimNote`, and never fake a real integration.
- Sample cast: Nadia Haddad, Lena Fischer, Tomás Reyes, Kenji Sato. Use names, never gendered pronouns.

## Where things run

- Cloud sessions (claude.ai/code and the Claude app) run in the House environment, which has Node.
  `npm install`, then `npm run dev` or `npm run preview:build`.
