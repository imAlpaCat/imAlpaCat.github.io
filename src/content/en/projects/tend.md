---

order: 1
title: tend
year: "2026"
summary: Track resource usage and time to idle shutdown on a remote GPU workstation. Get a warning or let tend run a brief keep-warm pulse.
tags: [Rust, Linux, NVIDIA GPU, TUI]
href: https://github.com/imAlpaCat/tend
---

A shared server can be busy while your container sits idle. tend reads CPU quotas and memory usage from Linux cgroups and checks NVIDIA GPU utilization to estimate how close your workstation is to an idle shutdown.

## Reading the terminal dashboard

The overview shows the idle countdown. Press `2` to see resource charts or `3` to review the events that reset the timer or triggered a warning.

The background service and terminal interface ship as a single Rust binary. Monitoring continues after you disconnect from SSH, even without systemd. You can opt for notifications alone or enable short keep-warm pulses. A pulse stops as soon as tend detects a new GPU workload.
