import { IS_TOUCH } from "./device";

/** typing into a text field (cheat box) must never drive the game */
const isTyping = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

/**
 * Keyboard + pointer-lock mouse + typed-letter stream (for cheat codes), plus a virtual layer the on-screen
 * touch controls write into (src/touch.ts): virtual keys/buttons, an analog stick and look deltas. Game code
 * reads one API either way.
 */
export class Input {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private buttons = new Set<number>();
  private justClicked = new Set<number>();
  /** held by on-screen buttons */
  private vKeys = new Set<string>();
  private vButtons = new Set<number>();
  mouseDX = 0;
  mouseDY = 0;
  wheel = 0;
  locked = false;
  /** letters typed since last frame (cheat codes) */
  typed = "";
  /** when false (menus), gameplay input is ignored but we still track state */
  enabled = true;
  /** virtual joystick, -1..1 (y up = forward) */
  stickX = 0;
  stickY = 0;
  readonly touch = IS_TOUCH;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener("keydown", (e) => {
      if (isTyping(e)) return;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.justPressed.add(e.code);
      this.keys.add(e.code);
      if (/^Key[A-Z]$/.test(e.code)) this.typed += e.code.slice(3);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => { this.keys.clear(); this.buttons.clear(); this.releaseAll(); });
    document.addEventListener("pointerlockchange", () => {
      if (this.touch) return;
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.keys.clear(); this.buttons.clear(); }
    });
    document.addEventListener("mousemove", (e) => {
      if (!this.locked || this.touch) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    // pointer events, not mouse events: Babylon preventDefault()s pointerdown, which suppresses mousedown.
    // Touches on the canvas are camera drags (handled by the touch controls), never clicks.
    canvas.addEventListener("pointerdown", (e) => {
      if (!this.locked || e.pointerType === "touch") return;
      this.buttons.add(e.button);
      this.justClicked.add(e.button);
    });
    window.addEventListener("pointerup", (e) => this.buttons.delete(e.button));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("wheel", (e) => { if (this.locked && !this.touch) this.wheel += Math.sign(e.deltaY); }, { passive: true });
  }

  /** start taking gameplay input: pointer lock on desktop; on touch devices there is nothing to lock */
  lock() {
    if (this.touch) { this.locked = true; return; }
    const p = this.canvas.requestPointerLock({ unadjustedMovement: true } as never) as unknown as Promise<void> | undefined;
    p?.catch?.(() => this.canvas.requestPointerLock());
  }

  /** stop taking gameplay input (pause / shop); desktop does this through pointerlockchange */
  unlock() {
    if (this.touch) { this.locked = false; this.releaseAll(); }
    else if (document.pointerLockElement) document.exitPointerLock();
  }

  down(code: string) { return this.enabled && (this.keys.has(code) || this.vKeys.has(code)); }
  pressed(code: string) { return this.enabled && this.justPressed.has(code); }
  mouse(btn: number) { return this.enabled && (this.buttons.has(btn) || this.vButtons.has(btn)); }
  clicked(btn: number) { return this.enabled && this.justClicked.has(btn); }

  /** -1..1 left/right from keys or the stick */
  axisX() {
    if (!this.enabled) return 0;
    const k = (this.down("KeyD") || this.down("ArrowRight") ? 1 : 0) - (this.down("KeyA") || this.down("ArrowLeft") ? 1 : 0);
    return k || this.stickX;
  }
  /** -1..1 back/forward from keys or the stick */
  axisY() {
    if (!this.enabled) return 0;
    const k = (this.down("KeyW") || this.down("ArrowUp") ? 1 : 0) - (this.down("KeyS") || this.down("ArrowDown") ? 1 : 0);
    return k || this.stickY;
  }
  /** stick pushed (almost) all the way = run, like GTA on phones */
  get stickRun() { return this.enabled && Math.hypot(this.stickX, this.stickY) > 0.9; }

  // ---- virtual layer (on-screen buttons) ----
  pressKey(code: string) { if (!this.vKeys.has(code)) this.justPressed.add(code); this.vKeys.add(code); }
  releaseKey(code: string) { this.vKeys.delete(code); }
  pressButton(btn: number) { if (!this.vButtons.has(btn)) this.justClicked.add(btn); this.vButtons.add(btn); }
  releaseButton(btn: number) { this.vButtons.delete(btn); }
  releaseAll() { this.vKeys.clear(); this.vButtons.clear(); this.stickX = this.stickY = 0; }

  /** call once per frame after consumers have read input */
  endFrame() {
    this.justPressed.clear();
    this.justClicked.clear();
    this.mouseDX = this.mouseDY = 0;
    this.wheel = 0;
    this.typed = "";
  }
}
