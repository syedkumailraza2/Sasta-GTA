/**
 * Phones and tablets: a touch screen and no mouse. Touch laptops keep the keyboard/mouse game.
 * Add ?touch=1 to the URL to force the touch controls on a desktop (handy for testing), ?touch=0 to turn them off.
 */
const force = new URLSearchParams(location.search).get("touch");
export const IS_TOUCH = force === "1" ? true : force === "0" ? false : matchMedia("(hover: none) and (pointer: coarse)").matches;

if (IS_TOUCH) document.documentElement.classList.add("touch");
