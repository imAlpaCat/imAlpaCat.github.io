# Security Policy

## Scope

This repository builds a purely static HTML/CSS/JS website with no backend server, database, authentication, or third-party tracking scripts.

Security-relevant areas include:
- Build-time HTML rendering (`set:html` on author-controlled YAML content and JSON-LD serialization).
- Runtime URL handling in `src/motion/portrait.ts` (restricted to `http:` / `https:` links and escaped output).
- Local development tools (`tools/serve.mjs`, bound strictly to `127.0.0.1` with path-traversal protection).
- GitHub Actions workflow permissions (least-privilege `contents: read` by default; `pages: write` scoped strictly to the deploy job).

## Reporting a Vulnerability

If you discover a security issue, please avoid opening a public issue with exploit details. Instead, use GitHub's private vulnerability reporting feature (if enabled on the repository) or contact the maintainer directly via the email listed in the repository profile.
