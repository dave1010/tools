---
title: Electronics Workbench
description: Build circuits and probe simulated signals
category: Learning & Education
---

# Electronics Workbench

Choose a circuit or start blank. Pick a component, then click the grid to place it. Drag parts or the background to move and pan. Click one blue terminal then another to wire them. Only connected endpoints join electrically. Crossings have no effect. Select a wire to delete it. Connect a ground reference to each circuit.

- Select a part to edit it. R rotates, F fits, Delete removes and Esc cancels. Ctrl or Cmd with Z undoes, Shift Z redoes and S saves the project. Open accepts the saved JSON. SVG exports the current view.
- Choose a probe then a terminal, or select a pin in the oscilloscope. Scrub the plot to read instantaneous values. The meter measures from terminal 1 to 2 (left to right before rotation). Gate meters measure output relative to ground. Negative power indicates delivery.
- Save CSV exports both channels in volts with time in seconds. Listen B plays one second of the repeated window, normalized with DC removed. Non-periodic windows can click. Logic mode uses a 2.5 V threshold.
- Changing the circuit restarts the simulation from zero energy. Each window uses 1,200 backward Euler steps, so shorten it for rapidly changing signals.

## Model

The nodal solver uses a 10 GΩ leakage path at each node. Voltage sources and closed switches have 0.1 Ω series resistance. Pulses run from zero to the chosen high level at 50% duty. Diodes use a forward voltage plus 1 Ω when conducting. Logic gates have implicit supplies, 0 or 5 V outputs, 40 Ω output resistance and a one-sample delay. The idealized teaching model has no thermal, breakdown or component rating checks. Projects support up to 36 components and 100 wires.
