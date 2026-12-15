---

title: Art Picker
order: 1
year: "2026"
summary: Curating a personal illustration pool from 10k+ anime artworks — pre-filtering with off-the-shelf classifiers, then training a lightweight taste scorer over SigLIP embeddings in three human-in-the-loop rounds (89% → 94% acceptance).
tags: [SigLIP, Few-Shot, Human-in-the-Loop]
---

The portrait on this site's home page swaps on every visit; the 400+ curated portraits in the pool were selected through this pipeline.

## Pipeline

1. Filter out obvious rejects with off-the-shelf models: NSFW/suggestive tags, low aesthetic quality, and heavy text overlays.
2. Label a few hundred candidates as keep / drop and fit a small linear taste scorer on frozen SigLIP image embeddings.
3. Rank remaining candidates, review top slices manually, and fold the new labels back into the training set.

After three active-learning rounds, manual acceptance of top-ranked candidates rose from 89% to 94%.
