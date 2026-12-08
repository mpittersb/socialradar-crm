<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# shadcn/ui components

This project uses the `radix-nova` style registry (see `components.json`). A shadcn MCP server is configured (`.mcp.json`) — use it to browse, search, and view exact source before touching any `components/ui/*` file.

- Never hand-write or reconstruct a shadcn component (or its markup/classes) from memory. Fetch it from the shadcn MCP server or `ui.shadcn.com` first.
- Before adding a new UI primitive, use the MCP server to find it in the registry and install it with `npx shadcn@latest add <name>` rather than composing it manually from other primitives.
- When a component has multiple engine variants (Radix UI / Base UI / React Aria), match whatever the rest of `components/ui/` already uses — check existing imports (currently Radix UI, with Base UI used only where Radix has no equivalent primitive, e.g. `combobox`).
- If unsure which variant or style the registry will return, ask or check `components.json` (`style` field) before installing.
- If a request would require deviating from the shadcn/ui design system (custom one-off colors/CSS instead of a registry variant, hand-rolled markup instead of the installed primitive, etc.), do NOT silently do it. Warn the user that it doesn't respect the shadcn style before implementing, and prefer achieving the request with existing variants/tokens (e.g. `variant="default"`, `variant="destructive"`) when that's possible.

