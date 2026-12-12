---
title: Town Lab
description: Simulate traffic and growth in your town
category: Mapping & Visualization
---

# Town Lab

Select **Bournemouth + m1** to start with real streets and a Morebus route. Or find a town by name or latitude, longitude. The fictional Port Willow demo also works offline once loaded. Loading another town replaces your current plan. Save the project first if you want to return.

## Try a planning experiment

1. Pause and switch to Traffic. Inspect a busy red road. Choose Closure and click a square to close it. Apply Closure again to reopen it. Watch employment and congestion change.
2. Drag a new road across the river, place jobs near homes or add a school. Painting over an existing zone replaces it. Clear removes the zone and any road. Undo returns to the start of the previous edit, including the date.
3. Select Bus access. Add stops along roads and lower the bus headway for a more frequent service. Compare ridership with the daily cost.
4. Run for a few weeks. Can you keep at least 1,000 residents, a balanced budget and 70% happiness? The chart tracks the last 90 days of population. A JSON save includes geography, zoning, the latest bus snapshot and simulation state. PNG captures the map.

## How the town works

The study area is a 3.2 km square. Street geometry and some land use come from OpenStreetMap. Each 100 m cell can contain a road and one zone. Unclassified roadside land gets a repeatable mix of homes and businesses. Population, finances, service levels, congestion and travel are simulations. Use these numbers for experiments only.

- 55% of residents seek work. Each job square supports 85 workers. A breadth-first search fills nearby vacancies in grid order along connected road cells. Roads connect orthogonally and ignore one-way restrictions, bridges at different levels and trips outside the study area.
- Dark dots illustrate commuter paths. Road loads above 120 drivers contribute to congestion. All stops form one simplified network. A stop within four grid units of each end lets a share of commuters take the bus. More frequent service attracts riders and costs more. The model assumes transfers are always available.
- Taxes fund schools, parks, roads and buses. Access to employment, parks, schools and stops attracts residents. High taxes, congestion and debt discourage growth. Each home square holds up to 80 people.

## Data

[Photon](https://photon.komoot.io/) receives place searches. If the request fails, the same query goes to [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) using [GeoNames](https://www.geonames.org/) data. Coordinates bypass both services. [OpenFreeMap](https://openfreemap.org/) serves [OpenMapTiles](https://openmaptiles.org/) using [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Tile requests reveal the selected area. Coverage varies.

[Morebus](https://morebus.arcticapi.com/network) supplies line choices, route variants, named stops and vehicle snapshots in its service area. Get lines, choose one and Apply. Blue lines and circles mark the route and stops. Gold dots show vehicle positions when available. Refresh requests another snapshot. The time shown is retrieval time. The planning clock and frequency slider affect simulated commuters only. Outside the network, place your own stops.

Project files are processed in the browser and can include location and third-party map data. Check provider terms before redistributing.
