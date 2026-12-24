// These designs use only the parts and parameters available in the editor.
function kit(add) {
  function ball(x, y, size = 16, color = "#64e3ff") {
    return Object.assign(add("mass", x, y), {
      size,
      marble: true,
      color,
      launch: 0,
    });
  }
  function rail(x, y, u, v, bend = 0) {
    return Object.assign(add("track", x, y), { dx: u - x, dy: v - y, bend });
  }
  function ramp(...points) {
    for (let i = 1; i < points.length; i++)
      rail(...points[i - 1], ...points[i]);
  }
  function bumper(x, y, size, kick = 0) {
    return Object.assign(add("bumper", x, y), { size, kick });
  }
  return { ball, rail, ramp, bumper };
}
const setup = (ball, gravity = 2, drag = 0.23) => ({
  selected: ball.id,
  physics: true,
  collisions: true,
  gravity,
  drag,
  restitution: 0.55,
});
export const runs = {
  cascade: [
    "Marble switchbacks",
    "Follow the marble down four ramps into the cup. Drag a track endpoint to change the slope.",
    ({ add }) => {
      const { ball, rail, ramp } = kit(add);
      const p = ball(-225, -385, 19);
      rail(-255, -320, 168, -205);
      rail(255, -135, -168, -20);
      rail(-255, 50, 168, 165);
      rail(255, 235, -168, 350);
      rail(-255, -420, -255, 415);
      rail(255, -420, 255, 415);
      ramp([-255, 415], [-100, 415], [-100, 365]);
      return setup(p);
    },
  ],
  bowl: [
    "Gravity bowl",
    "Marbles meet in a curved track. Change the bend, damping or restitution and compare the next crossing.",
    ({ add }) => {
      const { ball, rail } = kit(add);
      const p = ball(-258, -190, 22);
      ball(181, -155, 28, "#ffba58");
      ball(0, 110, 19, "#f68cbb");
      rail(-320, -120, 320, -120, 315);
      return setup(p, 3, 0.08);
    },
  ],
  pegs: [
    "Peg waterfall",
    "Change a peg’s kick or move a marble sideways to send it into a different bin.",
    ({ add }) => {
      const { ball, rail, bumper } = kit(add);
      const p = ball(-107, -355);
      ball(13, -375, 16, "#ffce7a");
      ball(122, -350, 16, "#ff90c8");
      for (let j = 0; j < 6; j++)
        for (let i = 0; i < 4 + (j % 2); i++) {
          const peg = bumper((i - 1.5 - (j % 2) * 0.5) * 100, j * 90 - 245, 19);
          peg.bounce = 0.58;
        }
      rail(-265, -390, -265, 390);
      rail(265, -390, 265, 390);
      rail(-265, 390, 265, 390);
      for (let x = -150; x <= 150; x += 100) rail(x, 310, x, 390);
      return setup(p, 2, 0.25);
    },
  ],
  pinball: [
    "Pocket pinball",
    "Launch with Enter. Hold the arrow keys or on-screen paddles. Each bumper scores 100. How high can you score in three balls?",
    ({ add }) => {
      const { ball, rail, ramp, bumper } = kit(add);
      const p = ball(230, 342, 16, "#f2fbff");
      p.launch = 1880;
      ramp(
        [-280, 260],
        [-280, -310],
        [-155, -435],
        [125, -435],
        [268, -292],
        [268, 395],
      );
      rail(192, 395, 192, -242);
      rail(-280, 260, -153, 340);
      rail(192, 260, 65, 340);
      rail(-280, -100, -224, -42);
      rail(192, -100, 136, -42);
      for (const [x, y] of [
        [-136, -215],
        [50, -195],
        [-40, -65],
      ])
        bumper(x, y, 43, 1150);
      for (const [x, y] of [
        [-192, 117],
        [104, 117],
      ])
        bumper(x, y, 28, 850);
      for (const sign of [-1, 1])
        Object.assign(add("flipper", -44 + 110 * sign, 340), {
          dx: -sign * 81,
          dy: 34,
        });
      return setup(p, 1.65, 0.105);
    },
  ],
};
