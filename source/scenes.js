// The three 3D scenes in one file, so the 3D library is downloaded once. site.js starts them.
import { startPlan } from "./plan.js";
import { startRoom } from "./room.js";
import { startHall } from "./hall.js";
import { paintHall } from "./hall-look.js";

window.SCENES = { startPlan, startRoom, startHall, paintHall };
document.dispatchEvent(new Event("scenes"));
