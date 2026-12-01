export type Cheat = { code: string; desc: string; run: () => string | void };

/** GTA-style cheats: type the code while playing (no need to open anything), or enter it in the cheat box. */
export class Cheats {
  private buffer = "";
  constructor(private list: Cheat[], private onActivate: (c: Cheat, msg: string) => void) {}

  get all() { return this.list; }

  /** typed into the cheat text box: case and spaces don't matter. Returns false for an unknown code. */
  tryCode(text: string) {
    const code = text.toUpperCase().replace(/[^A-Z]/g, "");
    const c = this.list.find((x) => x.code === code);
    if (!c) return false;
    this.buffer = "";
    this.onActivate(c, c.run() || c.desc);
    return true;
  }

  feed(letters: string) {
    if (!letters) return;
    this.buffer = (this.buffer + letters).slice(-24);
    for (const c of this.list) {
      if (this.buffer.endsWith(c.code)) {
        this.buffer = "";
        const msg = c.run() || c.desc;
        this.onActivate(c, msg);
        return;
      }
    }
  }
}
