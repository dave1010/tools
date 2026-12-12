---
title: Design Your Own Ecosystem
description: Evolve species in a living habitat
category: Learning & Education
---

# Design Your Own Ecosystem

Watch plant growth, grazing, predation and inheritance shape a miniature world. One step is one day. A season lasts 30 days and a year lasts 120. Use the speed menu to accelerate time. Actual speed depends on your device.

## Experiments

- **Willow valley** starts with two species and a river. Paint forest as cover or water to isolate a population. Painting pauses time and displaces animals on newly flooded ground.
- **Predator island** starts with many foxes. Watch the grazers and hunters rise and fall. Try introducing more prey before the last hunters disappear.
- **Long winter** favours warmer coats. Design two competing grazers, then compare mean insulation after several years.
- **Rabbit boom** starts with a large herd and no predators. Rewind to introduce foxes or increase rainfall before the plants run out.

Select **+ Species** to copy an existing design. Choose a diet before release. Change speed, sensing radius, insulation and fertility, then release a group randomly with the button beside Group size. The Release brush places groups where you click. To protect the browser there are six species slots and 400 living animals maximum.

Inspect a creature to pause and trace its parent or offspring. The dashed circle shows its sensing radius. The family archive retains up to 1,600 deaths. Species design sliders change the starting traits of future arrivals. Compare those settings to the averages of the living population.

The teal controls switch panels. Climate settings affect the whole world. Drought overrides rainfall for 35 days. Ice age changes the temperature offset until you move it back. Wildfire clears vegetation and reduces nearby animals' energy.

## How the model works

An inherited decision rule scores eight directions using food attraction, predator avoidance, movement persistence and forest cover, with a little random exploration. Hunters pursue the nearest grazer within range. Forest reduces hunting success but slows plant growth. Grass grows faster in warm, wet weather. The dashed green chart line is plant cover as a percentage of the entire map, including water.

Moving faster, sensing farther, higher fertility and unsuitable insulation cost energy. Animals with enough energy can reproduce asexually, sharing energy with the child. Both physical traits and behaviour weights mutate. Age, predation and starvation can end a lineage. This is an educational model with invented parameters. Extinction is possible in every scenario.

## History and files

Rewind replays from deterministic checkpoints. Latest returns to the original present. Playing, stepping or editing a past state creates a new timeline. The last 41 checkpoints are retained, one every ten days and after interventions. The chart and CSV include up to 480 days.

Save downloads the current world, lineage archive, chart and random generator state as JSON. Open restores that moment paused and starts a fresh rewind buffer. Data stays in your browser. Reset or changing scenario replaces the current world.

Outside form controls, Space toggles playback, Right Arrow advances one day and Escape switches to inspect mode.
