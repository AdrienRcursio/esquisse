# Esquisse

**Sketch workflows, data models and mind maps, then hand them to Claude to build the real thing.**

Esquisse is a small diagram editor made for preparing n8n workflows and AI agents. You draw the process (or let Claude draw a first draft from a meeting transcript), validate it with the people who do the work, then export it as structured text that Claude can turn into a workflow or an agent.

[Try it online](https://adrienrcursio.github.io/esquisse/) · [Download](https://github.com/AdrienRcursio/esquisse/releases/latest) · [Version française](README.fr.md)

![Esquisse demo: adding a step, marking it as a hypothesis, exporting for Claude, switching to French](docs/images/demo.gif)

## Why

- **One file, no install, no account.** Esquisse is a single HTML file. Double-click it and it runs in your browser, offline. Your diagrams stay on your computer.
- **Made for AI agents.** Diagrams are plain JSON. An agent can write one, Esquisse lays it out automatically, and **Export › Text for Claude** turns any diagram into a structured brief: steps in order, data in and out, data model, open hypotheses, then the full JSON.
- **Made for workshops.** Mark any box as a hypothesis to validate, add a comment saying what to check, and see at a glance what still needs confirming.
- **French and English.** Switch language at any time with the FR / EN buttons.

## What you can draw

| | |
|---|---|
| **Process flows** | starts, steps, decisions, ends, with actors, lanes (groups) and Yes/No branches |
| **Data models** | entities with typed fields, shown as cylinders or detailed cards, linked by 1-1, 1-N or N-N relationships |
| **Data flows** | which step reads or writes which fields of which entity |
| **Mind maps** | a central idea with branches on as many levels as needed (Tab: child branch, Enter: sibling) |
| **Notes** | sticky notes outside the flow |

![The editor with a fictitious invoice reminder process](docs/images/editor.png)

## Get started

1. [Download](https://github.com/AdrienRcursio/esquisse/releases/latest) `esquisse.html`, or use the [online version](https://adrienrcursio.github.io/esquisse/).
2. Open it in your browser. Diagrams are saved automatically in the browser.
3. To keep them as files, click **Save** (a `.esquisse.json` file), or choose a folder from the home screen (Chrome or Edge): every diagram is then written there automatically, and Claude can read and edit it through the connector below. A synced folder (OneDrive, Dropbox…) works well.

Try it with [`examples/invoice-reminder.esquisse.json`](examples/invoice-reminder.esquisse.json) (**Open** or **Import › Paste JSON**).

| Action | How |
|---|---|
| Create a box | Pick a tool on the left (or press E, D, O, B, M, N, G), then click on the canvas |
| Link two boxes | Drag from a blue dot to the other box |
| Create a linked step | Drag from a blue dot and release on empty space |
| Edit a text | Double-click the box, the link or an entity field |
| Hypothesis, actor, color, fields | Right-hand panel |
| Undo / redo | Ctrl+Z / Ctrl+Y |
| Copy, paste, duplicate, delete | Ctrl+C, Ctrl+V, Ctrl+D, Delete |

## Use it with Claude (MCP connector)

The connector lets Claude list, read, create and edit the diagrams of your folder, for example:

- “Read the transcript of yesterday's workshop and draw the process in Esquisse.”
- “Read the *Invoice reminders* diagram and build the matching n8n workflow.”
- “In that diagram, add a manager approval before the email is sent.”

A diagram open in Esquisse updates on screen within a few seconds when Claude changes it.

**Install** (requires [Node.js](https://nodejs.org) 20 or later): download `esquisse-mcp.mjs` from the [latest release](https://github.com/AdrienRcursio/esquisse/releases/latest), then:

- **Claude Code**
  ```bash
  claude mcp add esquisse -s user -e ESQUISSE_DOSSIER="/path/to/your/diagrams" -- node "/path/to/esquisse-mcp.mjs"
  ```
- **Claude Desktop**: Settings › Developer › Edit config, then add to `mcpServers`:
  ```json
  "esquisse": {
    "command": "node",
    "args": ["/path/to/esquisse-mcp.mjs"],
    "env": { "ESQUISSE_DOSSIER": "/path/to/your/diagrams" }
  }
  ```

Set `ESQUISSE_LANG=fr` to get the diagram text in French (default: English).

The tool names are French, as the file format:

| Tool | What it does |
|---|---|
| `aide_format_esquisse` | describes the file format |
| `lister_schemas` | lists the diagrams of the folder |
| `lire_schema` | reads a diagram, as structured text or JSON |
| `creer_schema` | creates a diagram (positions are optional) |
| `modifier_schema` | replaces a diagram with an edited version |

## File format

Diagrams are JSON files whose keys are in French (`noeuds` for nodes, `liens` for links, `titre` for title…). The full format, with the meaning of every key, is in [docs/FORMAT.md](docs/FORMAT.md).

## Privacy

Esquisse sends nothing anywhere: no server, no analytics, no account. The online version is a static page; your diagrams stay in your browser or in the folder you choose. The MCP connector runs on your computer and only reads and writes the folder you give it.

## Development

```bash
npm install
npm run dev        # local server
npm test           # tests
npm run build      # dist/index.html, a single file
npm run build:mcp  # mcp-dist/esquisse-mcp.mjs, the connector
```

- `src/format/`: file format, validation, editing operations, automatic layout, text for Claude (plain TypeScript, no React)
- `src/editeur/`: the `<EditeurSchema schema onChange theme />` React component, built on [React Flow](https://reactflow.dev)
- `src/app/`: the standalone app (storage, files, exports)
- `src/mcp/`: the MCP connector
- `src/i18n/`: French and English texts (`fr.ts` is the reference; `en.ts` must have the same keys)

Code names are in French. Issues and pull requests are welcome.

**Releases** are automatic: pushing a `v*` tag runs `.github/workflows/release.yml`, which builds and attaches `esquisse.html` and `esquisse-mcp.mjs`. Manual alternative: `npm run build` and `npm run build:mcp`, copy `dist/index.html` to `esquisse.html`, `dist/licenses.md` to `licenses-app.md` and `mcp-dist/licenses.md` to `licenses-mcp.md`, then run `gh release create vX.Y.Z esquisse.html mcp-dist/esquisse-mcp.mjs licenses-app.md licenses-mcp.md`. The online demo is redeployed on every push to `main`.

## License

[MIT](LICENSE). The release files include the licenses of the bundled libraries (`licenses-app.md`, `licenses-mcp.md`).

---

Made by Adrien Reymond, [Cursio](https://cursio.fr).
