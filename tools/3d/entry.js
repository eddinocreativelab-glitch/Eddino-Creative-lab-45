import { createLogo, mountPencil, mountPlay, renderLogoStill } from "./scene3d.src.js";
window.EDDINO_3D = { createLogo, mountPencil, mountPlay, renderLogoStill };
document.dispatchEvent(new CustomEvent("eddino:3d-ready"));
