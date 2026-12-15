---

title: agent‑infra
order: 2
year: "2026"
summary: A shared server handbook and skill repository used across Claude Code, Codex, and Antigravity — cluster submission, proxy networking, and strict filesystem guardrails.
tags: [Tooling, Knowledge Base]
---

When multiple coding agents work on the same GPU server, each one needs the exact same operational facts: how to submit cluster jobs, which hosts require a proxy, which directories are writable, and which credential paths must never be read.

Consolidating these into one shared repository lets every agent load only what it needs at startup — write once, update once, enforce everywhere.
