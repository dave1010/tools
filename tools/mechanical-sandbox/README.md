---
title: Mechanical Sandbox
description: Build gear trains and simulate moving linkages
category: Learning & Education
---

# Mechanical Sandbox

Tap the example name to browse 78 editable designs in 13 groups. Search by mechanism, filter by group, star favourites or revisit recent designs. **Random** chooses from the current results. **Next** cycles through the whole gallery. Undo returns to the previous design.

Start with **Advanced machines** to try a compound gearbox, three-hand clock, walking beam, planetary transmission or Newton’s cradle.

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

Choose **File → Blank workbench** to design a mechanism. Simulation runs locally.

## Workbench controls

- Open the bottom-left tool palette to choose a part or switch back to Move. With Move selected, drag a part to reposition it or drag the grid to pan.
- Pinch to zoom and slide two fingers to pan with any tool selected. A mouse wheel zooms around the pointer. **Fit** brings the whole mechanism back into view.
- Use the fullscreen button beside **+** to hide the header and inspector. Browsers without fullscreen support keep their own browser controls visible.
- Use the bottom-right **Inspector** button to see the example, edit the selected part, check measurements or change Trace, Labels, gravity and damping. Portrait phones keep a smaller live canvas above the inspector.
- **Edit** lets you pick a part by name, even if it is hidden. Set its position in millimetres, lock it against accidental dragging or enable a 25 mm grid snap. Wheel meshing takes precedence over grid snap.
- Choose **Select+** or Shift-click to select multiple parts. Drag the group, duplicate it or delete it. Duplicating both ends of a link copies the link too. Shafts and planetary assemblies move and duplicate together.
- **Measure** shows live values, power flow, velocity arrows and traces. Pin a reading and select another part. Compatible units share a graph, with the pinned series in orange. Wheels in the same drive also show their signed speed ratio.

## Build a marble run

Try **Marbles & pinball** in the gallery. **Marble switchbacks** leads to a catch cup, **Gravity bowl** uses a single curved track and **Peg waterfall** drops three marbles through a field of pegs.

1. Start with **File → Blank workbench**. Choose **Track** and drag a slope or tap its two ends. Tap again to extend from the last endpoint. Choose **Done** to finish the run.
2. Select a section with **Move**. Drag the gold midpoint to bend it, a circular end to resize it or the rest of the track to move it. Nearby endpoints snap together. Each section remains independently editable.
3. Place a **Ball** above the first slope and press **Run**. On an empty or track-only workbench the first ball enables gravity and joint collisions. In existing mechanisms, set gravity and joint collisions in **Physics** as needed.
4. Use **Edit** to change ball radius, track width, bend or bounce. Try **Bumper** with zero kick for a passive peg or increase its kick speed to send the marble away.

Balls use the joint solver, so they also work with springs and beams. Track sections are solid on both sides for balls and joints on their layer. They work even with joint-to-joint collisions off. Curves use short segments with rounded contacts. Motion approximates sliding discs without rotational friction.

## Play Pocket pinball

Choose **Pocket pinball** and press **Launch** or Enter. Hold the on-screen flippers or the left and right arrow keys. Each bumper hit scores 100 points. A drained ball returns to the launch lane. After three balls, **Play again** starts another round. **Reset** clears the score and restores the design.

To build your own, draw each **Flipper** from pivot to tip. A right-pointing flipper uses the left control and a left-pointing one uses the right control. Give a ball a positive **Launch** speed in mm/s to serve it upwards. The first such ball waits for launch and returns when it falls below the lowest guide on its layer. Add a flipper on that layer for three-ball scoring. Save and share preserve the table design, not a round in progress.

## Build a drive

1. Add a motor. Place a gear near its edge until their pitch circles snap together. A 20-tooth driver turns a 40-tooth gear at half the speed, in the opposite direction.
2. Select the gear and change its tooth count. To power a pulley, select **Motor drive**. Use a belt between two wheels for an open, non-slip transmission.
3. Add a slider, select Beam, click off-centre on a wheel and click the slider. Choose Run to animate. The slider starts on a horizontal guide. Tick Vertical guide for vertical motion.
4. Drag a part to change the design. A moved joint redefines the lengths of attached rods. A pin is fixed, a joint is free, and a slider moves along a straight guide. To tap a beam, connect a joint or slider to a point along it. Select the new link to adjust the attachment percentage. A tapped beam must have body endpoints.
5. Use the Ruler to measure between two points. Select parts to see live measurements. **Save CSV** exports up to 60 seconds of simulated readings at 30 Hz. Wheel coordinates track the hand tip or rim marker, link coordinates track their second attachment, and other parts track their centre. The downward axis is positive.

## Shafts and layers

In **Compound reduction**, the 12-tooth input drives a 60-tooth wheel. A 10-tooth pinion on that wheel’s shaft drives another 60-tooth wheel. The total reduction is 5 × 6 = 30, so 60 RPM becomes 2 RPM.

1. Select **Shaft** and tap a wheel, or use **+ Gear**, **+ Pulley** or **+ Cam** in Edit. The new wheel shares the original speed and centre on a free depth layer.
2. Choose a layer at the bottom of the canvas to isolate it and build there. **All layers** shows the assembly and places new parts on layer 1. There are 12 layers. Hiding a layer does not stop its motion.
3. Use **+ Independent axis** for a concentric wheel that rotates separately. Couple or detach wheels in Edit. Add a hand by setting its length. **Three-hand clock** has independent second, minute and hour shafts with 60× and 12× reductions.
4. To move an axle, select an individual wheel and change **Fixed centre** to orbit another wheel. The current offset defines its reach. Use another layer to keep the moving wheel clear of the driver.

## Special mechanisms

- **Ring** has internal teeth. A smaller gear touching the inner edge turns in the same direction.
- **Rack** adds a guided rack to a gear, or a powered pair on empty space. Travel stops at the end of the rack. Reverse or reset to return.
- **Cam** adds a circular eccentric with a vertical flat follower. Lift is twice the eccentricity.
- **Planet** creates a sun, planets, carrier and annulus. Hold the ring, sun or carrier. Changing the held member moves its motor to a free input if needed. Change the tooth counts together with **Resize planetary set**. The ring has the sun tooth count plus twice the planet tooth count. Stack another gear on the carrier to drive a second stage. Deleting a stage member removes the set.

## Physics

By default each driven train turns at its prescribed speed. Enable **Physics → Torque & inertia** to start from rest. Set motor torque, each wheel’s inertia and opposing load in Edit. A wheel with high inertia accelerates slowly. Excessive load stalls the motor. Try increasing the torque in **Overloaded motor**. **Spring return** demonstrates an unpowered wheel.

**Joint collisions** enables contact between circular joints and other joints, pins, gears or pulleys on the same layer. Restitution ranges from 0 (no rebound) to 1 (elastic). Change joint radius in Edit. Try the cradle with and without collisions.

## Save and share

**Reset** returns to the last design pose. Editing takes the current pose as a new starting point and clears the measurement history. **File → Restore autosave** recovers the most recent edit saved in this browser. Browsing examples does not overwrite it. **Save** downloads a JSON design for **Open**. **Export PNG** captures the visible workbench.

**Share link** embeds a compressed design in the URL fragment. Anyone with the link can read and edit a copy. No server storage is required. Use a JSON file for large designs or if the browser lacks compression support.

## Keyboard

Space toggles playback when the workbench is focused. Period advances 1/30 second, R resets, F fits and Escape cancels. V moves, U selects multiple parts and K measures. G places gears, M motors, P pulleys, B belts, A pins, J joints, S sliders, L beams, T springs, I rings, Q shafts, D racks, C cams and N planetary stages. O places a ball, H draws a track, Y places a bumper and E draws a flipper. Delete removes the selection. Use Ctrl or Cmd with D to duplicate, Z to undo, Shift Z to redo and S to save.

## Model and limits

This educational model advances at 240 Hz and supports 200 parts. Gear teeth are illustrative, with a 5 mm module. Fixed gears mesh by pitch-circle tangency on the same layer. Open belts preserve direction and adjust length. Each connected train supports one motor. A planetary stage has one held member and obeys the Willis equation. Other orbiting wheels do not acquire new gear meshes while moving.

Ideal torque assumes a single output taking all motor power. Physics mode reflects inertia and opposing loads through fixed ratios, with viscous damping. Springs and beam constraints can feed forces back to wheels and driven sliders. Followers remain in contact by construction. Contacts use simple circles and ignore tooth shape, tangential friction, beams and sliders. Fast bodies can tunnel through one another. Very stiff springs, extreme mass ratios or incompatible constraints can cause errors. A warning appears when beam length error exceeds 1 mm.
