---

example: true

title: Fitting a 27B Model onto One GPU for Evaluation
date: 2026-08-30
summary: Getting a 27B VLA model from out-of-memory on an 80GB GPU down to a one-hour evaluation sweep.
---

27B parameters in `bf16` take 54 GB on their own. Add the vision encoder, activations, and KV cache, and an 80 GB card runs out of memory right at the finish line.

## First, Make It Correct

Step one was purely avoiding OOM: offload vision encoder weights to CPU and shuttle them onto GPU on demand. Slow, yes — but it completed a full episode and established a verified baseline.

## Then, Make It Fast

With a trusted baseline in hand, we stacked optimizations one at a time while checking parity after every change:

1. Keep the vision encoder resident on GPU and pre-allocate the language model KV cache to episode horizon length.
2. Batch rollouts across multiple seeds of the same scene.
3. Separate simulation and model inference into two processes so neither blocks the other.

Total sweep time dropped from ~9 hours to roughly 1 hour.
