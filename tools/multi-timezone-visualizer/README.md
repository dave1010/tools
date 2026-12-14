---
title: Multi Timezone Visualizer
description: Compare global time windows at center.
category: Mapping & Visualization
---

Compare time zones on aligned 24-hour timelines. Your browser’s time zone is the only lane on first use. Add more using IANA names such as `America/New_York` or `Asia/Tokyo`.

- Drag any timeline or use **Go** to center a date and time in one of the displayed zones. **Now** resumes the live view.
- Tick labels mark local 00:00, 04:00, 08:00, 12:00, 16:00 and 20:00. All lanes share the same center instant, including across date and clock changes.
- Copy the address to share the lanes, working hours and any selected instant. The browser also remembers lanes and working hours for visits without URL settings.
- Green bars show Monday–Friday shifts by local start date. Overnight shifts continue into the following morning.
- Daylight and sunrise/sunset are approximate for the representative location in the [IANA time zone database](https://www.iana.org/time-zones). Geographic aliases use their representative location or the target zone’s location. Zones without geographic coordinates appear in gray.
- Zone names are filtered by the browser’s time zone support. A local time skipped during a clock change is rejected. If a local time occurs twice, **Go** selects the earlier occurrence.
