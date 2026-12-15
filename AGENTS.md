<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Skills de este proyecto

Las tres están instaladas en la cuenta (`~/.claude/skills` y la configuración de MCP), así que sirven aquí sin copiar archivos:

- **impeccable**: auditar y pulir pantallas. Lee `PRODUCT.md` y `DESIGN.md`. Revisión rápida: `~/.claude/skills/impeccable/scripts/impeccable detect --json components app`.
- **design-taste-frontend** (Taste Skill): páginas de presentación y textos de interfaz. Revisión: `node ~/.claude/skills/design-taste-frontend/scripts/copy-lint.mjs <html> --kind software`.
- **playwright**: probar en un navegador real a 375, 768, 1024 y 1440 px, en claro y oscuro, y sin internet.

Antes de dar algo por terminado: `npm test`, `npm run build` y una vuelta con Playwright. Borrar primero los `._*` que crea el disco.
