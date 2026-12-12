---
title: Video Motion Analysis Lab
description: Track motion and measure physics in video
category: Measurement & Sensors
---

# Video Motion Analysis Lab

The opening example models an ideal ballistic arc with a reference ruler, orientation mark, 60 samples per second and gravitational acceleration of 9.81 m/s². Select a plot to see how the values change. Click the chart to seek or use the arrows for individual samples.

## Measure your own clip

1. Open or drop a short, browser-compatible MP4 or WebM. All processing stays in the browser. Set **Samples/s** to the known source rate or a lower value. This is a sampling interval, so variable-rate clips or very high settings may repeat or skip frames. The analysis image is limited to 1920 pixels on its longest edge.
2. Use a fixed camera pointing perpendicular to the motion. Place a known length in the plane of motion. Enter its length in metres, choose **Ruler**, then click the two ends. Without calibration, measurements use pixels.
3. Pause on a starting frame. Select **Position** and click a distinctive feature. **Rotation** uses two clicks instead, the centre and a consistent point on the object. With **Step after mark** enabled, marking advances to the next sample for manual tracking.
4. With stepping off, mark a point and choose **Track forward**. This overwrites positions up to the out point. The tracker follows a small textured patch by comparing colours near its predicted position. It works best with small movements, steady lighting and high contrast. It can drift or jump to similar objects. Pause, check and correct the marks. Occlusions, rapid rotations, camera motion and large changes in size may require manual tracking.
5. Set **in** and **out** at the current sample to isolate an event. The chart and exports use this interval. Playback and stepping can still visit the entire clip.

## Interpretation

The origin is the bottom left of the analysis frame. X increases to the right, Y upwards. Velocity and acceleration come from a quadratic through three consecutive marks, even if the times between marks are unequal. End velocities are one-sided. Gaps between marks are connected in the chart. Orientation is counterclockwise from +X. Angular velocity takes the shortest turn, so keep rotations under half a revolution between samples.

The fitted g value is minus twice the quadratic coefficient of a least-squares height fit over the selected marks. Use this only for an object in free flight, with the camera level and a calibrated scale. A bounce or zoom invalidates that assumption. Estimates, especially acceleration, are sensitive to small marking errors. These are exploratory measurements.

## Save and export

**Project** saves JSON with sample rate, marks, range, ruler and playhead. Keep the source video separately and reopen it before loading the project. Opening another video, project or demo replaces the current session. **Reset** clears marks. Undo and redo apply to edits in this session.

**Export** offers CSV, a PNG of the annotated frame and silent annotated video. Video capture records the range in real time at your selected playback speed. Keep the tab visible. Playback smoothness and encoder support depend on the browser. CSV preserves the measurement timestamps independently of video export.

## Shortcuts

- Space plays or pauses when focus is on the workspace.
- Left and right arrows step through samples. Delete removes the current mark.
- P selects position, R rotation and C calibration. Escape cancels a pending two-point mark.
- I and O set the in and out points.
- Ctrl or Cmd + Z undoes. Add Shift to redo.
