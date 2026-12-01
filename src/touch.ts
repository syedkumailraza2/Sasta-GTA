import type { Input } from "./input";

/** what the HUD should offer right now */
export type TouchState = {
  mode: "foot" | "car" | "boat" | "heli";
  gun: boolean;
  /** an [F] prompt is showing: vehicle to enter or shop to walk into */
  canF: boolean;
  /** the kinnar is asking for shagun */
  canG: boolean;
  /** emoji of the weapon in hand, shown on the attack button */
  icon: string;
};

type Btn = { el: HTMLElement; key?: string; mouse?: number; act?: () => void };

/** finger drag (px) → camera turn, relative to a mouse pixel */
const LOOK_GAIN = 2.6;
/** joystick radius in px */
const STICK_R = 56;

/**
 * On-screen controls for phones (GTA-mobile style):
 * - on foot, left half: floating joystick (appears under the thumb). Walk, push fully to run
 * - in vehicles: ◀ ▶ steering buttons on the left, ▲ gas / ▼ brake-reverse pedals on the right
 * - right half: drag to look around
 * - buttons that change with what you're doing (on foot / car / boat / heli / holding the katta)
 * Everything is written into Input's virtual layer, so the game code reads touch exactly like keys and mouse.
 */
export class TouchControls {
  readonly root: HTMLElement;
  private buttons: Btn[] = [];
  private last = "";
  private atkIcon!: HTMLElement;
  private jumpLbl!: HTMLElement;
  private fLbl!: HTMLElement;
  private upLbl!: HTMLElement;
  private downLbl!: HTMLElement;
  private mode = "";
  /** lets go of the joystick (when getting into a vehicle the arrows take over) */
  private resetStick = () => {};

  constructor(private input: Input, actions: { pause(): void; map(): void; cheat(): void }) {
    const root = (this.root = document.createElement("div"));
    root.id = "touchUI";
    root.className = "hidden";
    root.innerHTML = `
      <div class="tLook"></div>
      <div class="tStickZone"><div class="tStick hidden"><div class="tKnob"></div></div><div class="tStickHint">◀ ▲ ▶<br>chalo</div></div>
      <div class="tTop">
        <button class="tSmall" data-act="pause" aria-label="Pause">❚❚</button>
        <button class="tSmall" data-act="map" aria-label="Map">🗺️</button>
        <button class="tSmall tCheat" data-act="cheat">⌨️ CHEAT</button>
      </div>
      <div class="tCluster">
        <button class="tBtn tBig only-foot" data-mouse="0" aria-label="Attack"><span class="tAtk">👊</span></button>
        <button class="tBtn only-foot" data-mouse="2" aria-label="Slap">🖐️<small>THAPPAD</small></button>
        <button class="tBtn" data-key="Space" aria-label="Jump"><span class="tJump">⤒<small>KUUDO</small></span></button>
        <button class="tBtn only-foot" data-act="swap" aria-label="Switch weapon">⇄<small>HATHIYAAR</small></button>
        <button class="tBtn only-gun" data-key="KeyR" aria-label="Reload">↻<small>RELOAD</small></button>
        <button class="tBtn only-heli" data-key="ShiftLeft" aria-label="Down">⤓<small>NEECHE</small></button>
        <button class="tBtn only-road only-water" data-key="KeyH" aria-label="Horn">📯<small>HORN</small></button>
      </div>
      <div class="tSteer only-veh">
        <button class="tBtn tArrow" data-key="ArrowLeft" aria-label="Steer left">◀</button>
        <button class="tBtn tArrow" data-key="ArrowRight" aria-label="Steer right">▶</button>
      </div>
      <div class="tPedals only-veh">
        <button class="tBtn tArrow tBrake" data-key="ArrowDown" aria-label="Brake / reverse"><span class="tDownLbl">▼<small>BRAKE</small></span></button>
        <button class="tBtn tArrow tGas" data-key="ArrowUp" aria-label="Accelerate"><span class="tUpLbl">▲<small>GAS</small></span></button>
      </div>
      <div class="tInd only-road">
        <button class="tSmall" data-key="KeyQ" aria-label="Left indicator">◀</button>
        <button class="tSmall" data-key="KeyX" aria-label="Hazards">⚠</button>
        <button class="tSmall" data-key="KeyE" aria-label="Right indicator">▶</button>
      </div>
      <div class="tCtx">
        <button class="tBtn tF" data-key="KeyF"><span class="tFLbl">F</span></button>
        <button class="tBtn tG" data-key="KeyG">₹<small>SHAGUN</small></button>
      </div>`;
    document.body.append(root);
    this.atkIcon = root.querySelector(".tAtk")!;
    this.jumpLbl = root.querySelector(".tJump")!;
    this.fLbl = root.querySelector(".tFLbl")!;
    this.upLbl = root.querySelector(".tUpLbl")!;
    this.downLbl = root.querySelector(".tDownLbl")!;

    // ---- buttons ----
    const acts: Record<string, () => void> = { pause: actions.pause, map: actions.map, cheat: actions.cheat, swap: () => { input.wheel += 1; } };
    root.querySelectorAll<HTMLElement>("button").forEach((el) => {
      const b: Btn = { el, key: el.dataset.key, mouse: el.dataset.mouse !== undefined ? Number(el.dataset.mouse) : undefined, act: el.dataset.act ? acts[el.dataset.act] : undefined };
      this.buttons.push(b);
      el.addEventListener("pointerdown", (e) => {
        e.preventDefault(); e.stopPropagation();
        el.setPointerCapture(e.pointerId);
        el.classList.add("down");
        navigator.vibrate?.(8);
        if (b.key) input.pressKey(b.key);
        if (b.mouse !== undefined) input.pressButton(b.mouse);
        b.act?.();
      });
      const up = () => {
        el.classList.remove("down");
        if (b.key) input.releaseKey(b.key);
        if (b.mouse !== undefined) input.releaseButton(b.mouse);
      };
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      el.addEventListener("lostpointercapture", up);
      el.addEventListener("contextmenu", (e) => e.preventDefault());
    });
    // no synthetic click after a tap: otherwise opening the pause menu "clicks" whatever tab lands under the finger
    root.addEventListener("touchend", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });

    // ---- joystick (floats to wherever the thumb lands) ----
    const zone = root.querySelector<HTMLElement>(".tStickZone")!, base = root.querySelector<HTMLElement>(".tStick")!, knob = root.querySelector<HTMLElement>(".tKnob")!;
    let stickId = -1, ox = 0, oy = 0;
    const setKnob = (dx: number, dy: number) => {
      const d = Math.hypot(dx, dy), k = d > STICK_R ? STICK_R / d : 1;
      dx *= k; dy *= k;
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const m = Math.hypot(dx, dy) / STICK_R;
      const dead = m < 0.12 ? 0 : 1;
      input.stickX = (dx / STICK_R) * dead;
      input.stickY = (-dy / STICK_R) * dead;
    };
    zone.addEventListener("pointerdown", (e) => {
      if (stickId !== -1) return;
      e.preventDefault();
      stickId = e.pointerId; zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      ox = e.clientX; oy = e.clientY;
      base.style.left = `${ox - r.left}px`; base.style.top = `${oy - r.top}px`;
      base.classList.remove("hidden"); zone.classList.add("active");
      setKnob(0, 0);
    });
    zone.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) setKnob(e.clientX - ox, e.clientY - oy); });
    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== stickId) return;
      stickId = -1; input.stickX = input.stickY = 0;
      base.classList.add("hidden"); zone.classList.remove("active");
    };
    zone.addEventListener("pointerup", endStick);
    zone.addEventListener("pointercancel", endStick);
    this.resetStick = () => {
      if (stickId !== -1 && zone.hasPointerCapture(stickId)) zone.releasePointerCapture(stickId);
      stickId = -1; input.stickX = input.stickY = 0;
      base.classList.add("hidden"); zone.classList.remove("active");
    };

    // ---- look (drag on the right side) ----
    const look = root.querySelector<HTMLElement>(".tLook")!;
    let lookId = -1, lx = 0, ly = 0;
    look.addEventListener("pointerdown", (e) => {
      if (lookId !== -1) return;
      e.preventDefault();
      lookId = e.pointerId; look.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY;
    });
    look.addEventListener("pointermove", (e) => {
      if (e.pointerId !== lookId) return;
      input.mouseDX += (e.clientX - lx) * LOOK_GAIN; input.mouseDY += (e.clientY - ly) * LOOK_GAIN;
      lx = e.clientX; ly = e.clientY;
    });
    const endLook = (e: PointerEvent) => { if (e.pointerId === lookId) lookId = -1; };
    look.addEventListener("pointerup", endLook);
    look.addEventListener("pointercancel", endLook);
  }

  setVisible(v: boolean) {
    if (this.root.classList.contains("hidden") === !v) return;
    this.root.classList.toggle("hidden", !v);
    if (!v) { this.input.releaseAll(); for (const b of this.buttons) b.el.classList.remove("down"); }
  }

  /** call every frame while playing; only touches the DOM when something changed */
  update(s: TouchState) {
    const key = `${s.mode}|${s.gun}|${s.canF}|${s.canG}|${s.icon}`;
    if (key === this.last) return;
    this.last = key;
    const r = this.root;
    if (s.mode !== this.mode) {
      // on foot = joystick, in any vehicle = arrow buttons: drop whatever the other one was holding
      if ((s.mode === "foot") !== (this.mode === "foot")) { this.resetStick(); this.input.releaseAll(); for (const b of this.buttons) b.el.classList.remove("down"); }
      this.mode = s.mode;
    }
    r.dataset.mode = s.mode;
    r.classList.toggle("gun", s.gun && s.mode === "foot");
    r.classList.toggle("canF", s.canF || s.mode !== "foot");
    r.classList.toggle("canG", s.canG);
    this.atkIcon.textContent = s.icon;
    this.jumpLbl.innerHTML = s.mode === "heli" ? "⤒<small>UPAR</small>" : s.mode === "foot" ? "⤒<small>KUUDO</small>" : "■<small>HANDBRAKE</small>";
    this.upLbl.innerHTML = s.mode === "heli" ? "▲<small>AAGE</small>" : "▲<small>GAS</small>";
    this.downLbl.innerHTML = s.mode === "heli" ? "▼<small>PEECHE</small>" : "▼<small>BRAKE</small>";
    this.fLbl.innerHTML = s.mode === "foot" ? "F<small>ANDAR</small>" : "F<small>UTRO</small>";
  }
}
