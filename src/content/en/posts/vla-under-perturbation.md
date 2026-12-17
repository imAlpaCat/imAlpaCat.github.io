---

example: true

title: Re-evaluating a VLA Model Under Perturbations
date: 2026-11-22
summary: How much success rate drops — and which execution stage breaks — when object positions, instruction phrasing, and camera angles shift.
---

Published success rates are usually measured under conditions close to the training distribution. LIBERO-Pro nudges the scene just enough — shifting object poses, rephrasing instructions, and rotating the camera — to reveal how much generalization actually remains.

This note logs re-evaluating RoMA-27B on a single A800 GPU under those perturbations.

## Setup

Four evaluation settings per suite, 50 episodes × 3 random seeds each:

| Setting      | Perturbation                                | Success Rate |
| ------------ | ------------------------------------------- | -----------: |
| Original     | Unchanged                                   |        91.3% |
| Object Pose  | Target shifted by 5–10 cm                   |        62.0% |
| Language     | Paraphrased verbs (e.g. "pick up" → "grab") |        84.7% |
| Camera Angle | Rotated 15° around table center             |        47.3% |

> Numbers in this table are sample placeholders; do not cite as real benchmark results.

## Where Rollouts Fail

An aggregate success rate hides the failure mode. Splitting every rollout into four stages — _reach, grasp, transport, place_ — makes the breakdown clear:

- Under **object pose shifts**, most failures happen during **reach**: the arm still moves toward the canonical training location.
- Under **camera rotations**, **grasp** failures spike: the gripper arrives near the object with a misaligned wrist pose.
- **Instruction paraphrases** barely affect the first two stages; errors cluster in scenes requiring disambiguation between two visually similar objects.

## Reproducibility

Each evaluation sweep takes a single config file:

```yaml
suite: libero_spatial
perturb: camera
angle_deg: 15
episodes: 50
seeds: [0, 1, 2]
```

```bash
python -m eval.run --config configs/camera-15.yaml
```

Every run records the resolved config, git commit, and seeds alongside the metrics so every number in the table traces back to a concrete run.[^1]

[^1]: Including uncommitted diffs — simulation evaluation results are surprisingly sensitive to tiny code edits.
