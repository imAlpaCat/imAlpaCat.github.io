---

title: RoMA‑27B × LIBERO‑Pro Reproduction
order: 0
year: "2026"
summary: Running a 27B Vision-Language-Action model on a single A800 GPU, re-evaluating it under LIBERO-Pro perturbations, and logging each memory and throughput optimization.
tags: [VLA, Simulation Eval, Single-GPU]
---

The hardest part of reproducing a paper is rarely the code itself — it is uncovering the exact conditions under which the reported numbers were measured.

## What Was Built

- Brought RoMA-27B up on a single A800 80GB GPU and verified inference parity step by step against the official release.
- Re-evaluated under LIBERO-Pro perturbation protocols: object pose shifts, instruction paraphrases, and camera viewpoint rotations.
- Segmented every episode into phases so failures could be attributed rather than collapsed into a single aggregate score.

## Results

Detailed numbers and failure breakdowns are written up in [Re-evaluating a VLA Model Under Perturbations](../../writing/vla-under-perturbation/).
