---
title: Mechanical Sandbox
description: Build gear trains and simulate moving linkages
category: Learning & Education
---

# Mechanical Sandbox

Choose from 60 editable examples in 11 groups or use **Next** to cycle through them. Each example includes an experiment. Undo takes you back to the previous design.

- Reverse the drive on the wave machine or inspect how four pistons share a radial engine crank.
- Compare rotation speeds in a gear flower, a belt ladder and a mixed transmission.
- Leave Trace on to watch a drawing machine sketch a knot or a drifting loop.
- Slow down a triple pendulum or watch two swings trade energy through a spring.
- Adjust the resonance bank motor to find which spring responds most strongly.
- Compare belt and gear directions in **Belt versus mesh**, or follow two routes around the **Gear octagon**.
- Watch a **Scissor jack** turn horizontal travel into lift, then compare the two piston strokes in **Twin strokes**.
- Leave Trace on for **Mirror pen** and change one motor speed to turn a straight line into loops.
- Try **Length race** and **Heavy versus light** to see how rod length and bob mass affect a pendulum.
- Drag a joint in **Elastic mesh** or change the small mass in **Tuned absorber**.

Choose **Blank workbench** to design a mechanism. Simulation runs locally.

## Workbench controls

- Open the bottom-left tool palette to choose a part or switch back to Move. With Move selected, drag a part to reposition it or drag the grid to pan.
- Pinch to zoom and slide two fingers to pan with any tool selected. A mouse wheel zooms around the pointer. **Fit** brings the whole mechanism back into view.
- Use the fullscreen button beside **+** to hide the header and inspector. Browsers without fullscreen support keep their own browser controls visible.
- Use the bottom-right **Inspector** button to see the example, edit the selected part, check measurements or change Trace, Labels, gravity and damping. On phones the inspector covers the lower part of the workbench.
- **File** contains Open, Save and Export PNG.

## Build a drive

1. Add a motor. Place a gear near its edge until their pitch circles snap together. A 20-tooth driver turns a 40-tooth gear at half the speed, in the opposite direction.
2. Select the gear and change its tooth count. To power a pulley, select **Motor drive**. Use a belt between two wheels for an open, non-slip transmission.
3. Add a slider, select Rod, click off-centre on a wheel and click the slider. Choose Run to animate. The slider starts on a horizontal guide. Tick Vertical guide for vertical motion.
4. Drag a part to change the design. A moved joint redefines the lengths of attached rods. A pin is fixed, a joint is free, and a slider moves along a straight guide. Rods and springs need a joint or slider at one end.
5. Use the Ruler to measure between two points. Select parts to see live measurements. **Save CSV** exports up to 60 seconds of simulated readings at 30 Hz. Wheel coordinates track the rim marker, link coordinates track their second attachment, and other parts track their centre. The downward axis is positive.

**Reset** returns to the most recent design pose. Editing takes the current pose as the new starting point and clears the measurement history. **Save** downloads this design as JSON for **Open**. **Export PNG** captures the visible workbench.

## Keyboard

Space toggles playback when the workbench is focused. Press period to step 1/30 second, R to reset, F to fit and Escape to cancel. V moves parts, G places gears, M motors, P pulleys, B belts, A pins, J joints, S sliders, L rods, T springs and K the ruler. Delete removes the selected part and its attachments. Ctrl or Cmd with Z undoes, Shift Z redoes and S saves.

## Model and limits

Fixed-axis gears have a 5 mm module and illustrative tooth profiles. The simulation propagates angular velocity through tangent pitch circles and ideal open belts. Each connected train accepts one motor. Ideal torque assumes a single output taking all motor power, without losses or load feedback. The wheel angles are prescribed, so external forces cannot stall the motor. Belt length adjusts to fit. The drawing is a layered schematic without collision detection.

Joints are point masses in kilograms. Gravity, linear springs and damping act on them. The solver advances at 240 Hz with iterative rod constraints. Very stiff springs, incompatible dimensions or extreme mass ratios can cause errors. The warning shows when rods miss their lengths by more than 1 mm. This is an educational model for exploring geometry and motion.
