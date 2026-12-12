---
title: The Physics of Everything
description: Paint living worlds and trigger chain reactions
category: Learning & Education
---

# The Physics of Everything

A local pixel sandbox with 20 brushes, six challenge scenes and a blank world. Pick a material, then click, drag or hold to paint. The suggested starting brush changes with each world. Skip to the next scene whenever you like, or choose Blank canvas for free play.

## Try these experiments

- **Floating gardens.** Sprinkle seeds on the water. The shoots branch against gravity. Switch gravity while they grow to change their direction.
- **Glassworks.** Pour sand on hot surfaces. Glass forms a barrier, so try moving the heat to where the sand collects.
- **Frostfall.** Put coolers under the waterfalls and watch the ice collect. Use a heater to melt it again.
- **Cloud factory.** Turn a pool into steam, then watch the rain return. Touch lava with water to make steam and solid rock.
- **Violet vortex.** Rotate gravity sideways. The attractive wells compete with the pull towards the pink drains. Paint a repeller beside a trapped pile.
- **Firefly parade.** Touch a wooden vine with the fire brush. Watch the glow spread along the canopy and across the oil.

## Controls

Drag to paint. Hold Shift or use the right mouse button to erase. Normally, materials fill empty space. Devices replace existing cells and the fire brush can ignite existing fuel. Enable **Replace existing material** to draw over anything. A brush size of 1 paints individual cells.

Space toggles playback. **Step** advances one tick. G rotates gravity and the square bracket keys change brush size. Ctrl/⌘ Z restores the snapshot before a paint stroke, scene change or gravity adjustment. Add Shift to redo. Undo and Open pause the scene so you can inspect it.

Save downloads a JSON snapshot of the scene, material grid, ages, gravity, counters and random generator state. Open restores that snapshot. PNG saves the current view without the brush cursor.

## Model

Each tick, cells exchange places according to local rules for density, movement and contact. Water sinks through oil. Hot gas rises and condenses after cooling. Attractions and repulsions add a local bias to gravity. The strokes behind the particles near a field show its direction. Challenge meters count cumulative changes during a run.

These are stylised cellular rules for experimentation, with no physical units or calibrated material properties. Devices can create or remove matter. Heat transfer uses direct contact and some transitions are probabilistic. The results are illustrative and unsuitable for predicting real physical systems.
