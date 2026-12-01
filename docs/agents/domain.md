# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root, or
- **`GLOSSARY-MAP.md`** at the repo root if it exists: it points at one `GLOSSARY.md` per context. Read each one relevant to the topic.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in. In multi-context repos, also check `src/<context>/docs/adr/` for context-scoped decisions.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo (most repos):

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

Multi-context repo (presence of `GLOSSARY-MAP.md` at the root):

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← system-wide decisions
└── src/
    ├── ordering/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← context-specific decisions
    └── billing/
        ├── GLOSSARY.md
        └── docs/adr/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

Domain terms are written in **French**, the project's domain language, and are never translated. The word in `GLOSSARY.md` is the same word as in the Prisma schema (`prisma/schema.prisma`) and as the label on screen: `etape`, `jalon`, `objectif`, `justification`, `chef`, `referent`, `niveau`, `parcours` — never `step`, `milestone` or any other English equivalent (§3.2 of `GUIDE-CODE-PROPRE.md`). A term that doesn't match the schema and the UI is a bug in the glossary, not a synonym.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders), but worth reopening because…_

## Examples in business-question sessions must match the screen

When a `/grill-with-docs` question uses a concrete example, build it from a state the app can really show: check in the code what the pages display or hide before writing it, then describe it in the screen's terms (steps visible, buttons present or absent). Say upfront when a message or a branch is only reachable from a stale screen or a direct call. An example the screen can never produce makes the person answering doubt the question, as happened on 2026-12-01 (zone 4, Q1: an Expert profile shown to a chef who lacked its spécialité, while locked steps are hidden).

Check the **consequences** an example states, not only its starting state: read what the code does next before writing "the chef loses what they typed" or "the button disappears". On 2026-12-01 (zone 5, Q3) the example claimed a refused send wipes the chef's message, while `MessageComposer` only clears the field when the send succeeds.

If an answer carries a decision beyond the question (a rights change, for instance), treat it as a question of its own and read which ADR lines it changes before writing anything.
