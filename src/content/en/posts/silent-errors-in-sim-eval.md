---

example: true

title: Silent Errors in Simulation Evaluation
date: 2026-10-15
summary: Coordinate frames, units, and random seeds — three bugs that never raise an exception yet invalidate every number.
---

Crashes are easy to fix. The dangerous bugs are the ones that finish cleanly and output plausible-looking numbers. Here are three I hit firsthand.

## Coordinate Frames

The simulator reported end-effector poses in world coordinates, while the policy predicted actions relative to the robot base. Both frames coincided in the default scene so everything looked healthy; the moment a scene moved the robot base off the origin, every action drifted by a constant offset.

## Units

One library spoke meters, another spoke millimeters. A 1000× mismatch usually blows up immediately — unless an intermediate normalization step quietly rescales the vector and hides the bug.

## Random Seeds

Seeding the simulator environment while forgetting to seed policy sampling produces different scores on every run. Averaging multiple runs makes the curve look smoother while quietly averaging over noise that should never have existed.
