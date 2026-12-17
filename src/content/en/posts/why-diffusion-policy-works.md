---

example: true

title: "Reading Notes: Why Diffusion Policy Works So Well"
date: 2026-06-12
summary: Formulating robot actions as a denoised trajectory sequence brings multimodal expressiveness and smoother motion.
---

Diffusion Policy frames visuomotor control as conditional denoising: given observations, iteratively denoise random noise into a short future action sequence.

## Multimodality

When going left around an obstacle and going right are both valid, a direct regression head averages the two modes and drives straight into the obstacle. A denoising distribution represents both modes cleanly and commits to one at sampling time.

## Action Chunking

Predicting a horizon of a dozen steps and executing the first few before replanning keeps motion temporally coherent instead of jittering frame by frame.
