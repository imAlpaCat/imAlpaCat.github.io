---

order: 1
title: tend
year: "2026"
summary: 在终端里查看远程 GPU 工作站的资源占用和空闲倒计时。临近自动关机时，tend 可以提醒你，或短暂唤醒工作站。
tags: [Rust, Linux, NVIDIA GPU, TUI]
href: https://github.com/imAlpaCat/tend
---

在共享服务器上，整台机器的负载很高，你的容器却可能已经空闲了很久。tend 从 Linux cgroup 读取当前容器的 CPU 配额和内存用量，再结合 NVIDIA GPU 利用率，估算离平台判定空闲还有多久。

## 在终端里看清工作站的状态

概览页显示空闲倒计时。按 `2` 可以查看资源占用曲线，按 `3` 可以回看事件记录，了解计时器为什么重置、何时触发了提醒。

后台服务和终端界面打包在同一个 Rust 可执行文件里，无需 systemd。断开 SSH 后，监控仍会继续。可以选择只接收提醒，也可以启用短时保活。一旦检测到新的 GPU 任务，保活进程就会退出。
