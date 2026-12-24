import { runs } from "./runs.js";
import { machines } from "./machines.js";
import { workshops } from "./workshops.js";

// Group, key, menu title and an experiment for the loaded design.
export const gallery = {
  "Marbles & pinball": Object.entries(runs).map(([key, [title, hint]]) => [
    key,
    title,
    hint,
  ]),
  "Engines & linkages": [
    [
      "press",
      "Crank press",
      "Count the turns of the small gear for one stroke of the press.",
    ],
    [
      "radial",
      "Radial engine",
      "Four pistons share a single crank pin. Follow them around the wheel as the crank turns.",
    ],
    [
      "boxer",
      "Boxer twin",
      "Opposite crank pins send the pistons out together. Change the motor speed and compare the piston speeds.",
    ],
    [
      "inline",
      "Inline four",
      "Watch the outer pair rise as the middle pair falls. Select a piston to graph its speed.",
    ],
    [
      "wave",
      "Wave machine",
      "Each crank leads its neighbour by 45°. Reverse the first motor to send the wave back.",
    ],
    [
      "rocker",
      "Four-bar rocker",
      "The right arm swings through an arc. Move its fixed pivot to change the swing.",
    ],
    [
      "trammel",
      "Elliptical trammel",
      "Two sliders run at right angles. Follow the off-centre joint as it draws an ellipse.",
    ],
  ],
  "Gears & belts": [
    [
      "belt",
      "Belt transmission",
      "Compare the speeds of the three wheels. The belt keeps them turning the same way.",
    ],
    [
      "flower",
      "Gear flower",
      "Six gears mesh with a single driver. Change the central tooth count to resize the flower.",
    ],
    [
      "ladder",
      "Speed ladder",
      "Follow the belts from large to small. The final pulley turns five times as fast.",
    ],
    [
      "clock",
      "Clockwork",
      "Count the direction reversals between the motor and the large wheel.",
    ],
    [
      "hybrid",
      "Belt & gears",
      "Two gear pairs share a belt. Predict which wheel turns fastest, then check its RPM.",
    ],
  ],
  "Drawing machines": [
    [
      "butterfly",
      "Butterfly plotter",
      "Leave Trace on. Two counter-rotating cranks guide the pen through a looping path.",
    ],
    [
      "knot",
      "Knot plotter",
      "These cranks turn at a 3:2 ratio. Try changing one motor by 1 RPM and watch the knot drift.",
    ],
    [
      "beat",
      "Drifting loops",
      "The motors differ by just 3 RPM. Watch the pen change direction as they slip out of phase.",
    ],
  ],
  Pendulums: [
    [
      "pendulum",
      "Double pendulum",
      "Watch the tip tumble. Reset, nudge one joint and compare the next few swings.",
    ],
    [
      "triple",
      "Triple pendulum",
      "Three freely swinging arms amplify tiny changes. Slow time to follow the last joint.",
    ],
    [
      "choir",
      "Pendulum wave",
      "Each string is slightly shorter than its neighbour. Watch the row fan out and regroup.",
    ],
    [
      "coupled",
      "Coupled swings",
      "A weak spring passes motion from one pendulum to the other. Try a stiffer spring.",
    ],
    [
      "circus",
      "Flying pendulum",
      "The pivot travels in a circle. Vary motor speed to turn a swing into a full loop.",
    ],
  ],
  "Springs & waves": [
    [
      "spring",
      "Spring suspension",
      "Compare the settling time with high and low drag.",
    ],
    [
      "bridge",
      "Spring bridge",
      "A heavy centre joint pulls the span down. Change its mass and watch the wave travel.",
    ],
    [
      "orbit",
      "Elastic orbit",
      "Three springs pull one joint along a winding path. Increase drag to find its resting point.",
    ],
    [
      "pulse",
      "Pulse train",
      "A compressed spring launches a pulse. Watch it reflect off the fixed end.",
    ],
    [
      "resonance",
      "Resonance bank",
      "Equal cranks drive five different springs. Which slider has the largest swing? Change the motor speed to shift the peak.",
    ],
  ],
  "Advanced machines": Object.entries(machines).map(([key, [title, hint]]) => [
    key,
    title,
    hint,
  ]),
  ...workshops,
};
