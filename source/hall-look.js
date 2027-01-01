// Gives the cloth, seats, walls and floor of the hall the colour the visitor picked. The LED wall, the light beams and
// every movement in hall.js keep their own colours, so nothing else changes. "red" is the hall as it was made.
import * as T from "three";

// hue, strength and brightness of the cloth; tint: what the warm lamps turn towards, and how much
const HALLS = {
  blue: { h: 0.565, s: 0.8, l: 1.12, lamp: "#d5e6ff", mix: 0.8 },
  sage: { h: 0.36, s: 0.42, l: 1, lamp: "#eafbe6", mix: 0.75 },
  peach: { h: 0.05, s: 0.72, l: 1.15, lamp: "#ffd9bd", mix: 0.5 },
  lavender: { h: 0.71, s: 0.5, l: 1.25, lamp: "#e6deff", mix: 0.8 },
};

export function paintHall(scene, name) {
  const look = HALLS[name];
  const hsl = {};
  const paint = (colour, keep) => {
    const first = (keep.firstColour ||= colour.clone());
    colour.copy(first);
    first.getHSL(hsl);
    // only the reds of the hall: wood, metal and skin-coloured parts stay
    if (look && hsl.h > 0.93 && hsl.s > 0.3) colour.setHSL(look.h, hsl.s * look.s, Math.min(1, hsl.l * look.l));
  };
  scene.traverse((o) => {
    if (o.isLight) {
      const first = (o.userData.firstColour ||= o.color.clone());
      o.color.copy(first);
      first.getHSL(hsl);
      if (look && hsl.s > 0.4 && (hsl.h < 0.12 || hsl.h > 0.93)) o.color.lerp(new T.Color(look.lamp), look.mix);
    }
    if (o.material?.isMeshStandardMaterial) paint(o.material.color, o.material.userData);
  });
  paint(scene.background, (scene.userData.back ||= {}));
  paint(scene.fog.color, (scene.userData.fog ||= {}));
}
