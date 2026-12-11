# Esquisse

Editor for workflow diagrams, data models and mind maps, built to prepare n8n workflows and Claude agents. Interface in French and English.

- Stack: Vite + React + TypeScript, React Flow (`@xyflow/react`), dagre, Vitest
- Main folders: `src/format/` (JSON format, no React, reusable), `src/editeur/` (`EditeurSchema` component), `src/app/` (standalone app), `src/mcp/` (MCP connector, Node), `src/i18n/` (French and English texts)
- Run locally: `npm run dev`
- Test: `npm test`
- Build: `npm run build`, which produces a single file `dist/index.html` that opens with a double-click
- MCP connector: `npm run build:mcp` produces `mcp-dist/esquisse-mcp.mjs`

## Project rules

- The JSON format (`src/format/types.ts`, described in `docs/FORMAT.md`) is the contract with agents: any change must stay compatible with existing files. Unknown fields are kept on export. Keys and values stay in French.
- `src/format/` never depends on React or the browser.
- Every visible text goes through `src/i18n/` (`fr.ts` is the reference, `en.ts` must have the same keys). A test fails if a French text is written directly in `src/app` or `src/editeur`.
- Names in the code are in French.
- No key, password or personal data in the code, the tests or the examples.

## Decisions

`DECISIONS.md` records past choices and their reasons. Read it before reopening a topic.
