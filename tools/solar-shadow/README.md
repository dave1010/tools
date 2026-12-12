---
title: Solar Shadow Simulator
description: Model sunlight, shadows and solar potential
category: Mapping & Visualization
---

# Solar Shadow Simulator

Start with the example garden or search for an address or a pair of coordinates in latitude, longitude order. The clock shows UTC throughout. Drag open ground to pan, use Shift-drag over objects to pan, and adjust the orbit and tilt controls to inspect the site.

- Click ground to place a sunlight probe. Select a building or block to move the probe to its roof.
- Drag objects to reposition them. Adjust height and orientation in the editor. Add blocks, trees and fences to explore proposed changes.
- Day and Year display ground-level direct sunlight as heatmaps. The numerical probe can be on a roof even when the heatmap is showing the ground.
- Space plays or pauses, left and right arrows step 15 minutes, Delete removes the selection and Ctrl/Cmd+Z undoes edits. Add Shift to redo.
- Save a local JSON project to restore the study. PNG captures the view and CSV records direct light at the probe every 15 minutes.

## How to interpret a study

The sun angles use the NOAA fractional-year approximation. Each day is sampled at 15-minute intervals. Annual estimates weight the 15th of each month by its number of days, sampling every 30 minutes. A worker computes a 160 by 160 ground grid and checks the probe separately against the building geometry.

The panel estimate assumes a horizontal panel at probe height, 20% efficiency and constant direct normal irradiance of 850 W/m² during unobstructed sunlight. Weather, diffuse light, reflections, panel temperature and system losses are excluded. This is for comparing scenarios, not forecasting generation.

Address searches go to [Photon](https://photon.komoot.io/). Building tiles come from [OpenFreeMap](https://openfreemap.org/) and [OpenMapTiles](https://openmaptiles.org/) using [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Only nearby mapped footprints are used, with a limit of 180 buildings. Heights can be inferred or missing. Trees and fences are opaque simplified shapes. Check dimensions locally.

[Mapzen elevation data via AWS Open Data](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) estimates a local slope over a 100 m radius and a horizon out to 2 km. The ground is represented by a sloping plane. If tiles are unavailable, you can still build a scene manually. Searching or loading a location sends the search text or relevant tile coordinates to the providers. Saved studies can contain location data.
