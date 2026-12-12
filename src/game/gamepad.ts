export type GamepadLayout = 'xbox' | 'playstation' | 'generic';

export interface GamepadState {
  connected: boolean;
  name: string | null;
  shortName: string | null;
  layout: GamepadLayout;
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  lt: number;
  rt: number;
  buttons: boolean[];
  justPressed: boolean[];
  justReleased: boolean[];
}

function applyRadialDeadzone(x: number, y: number, deadzone = 0.16): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return [0, 0];
  const clamped = Math.min(1, mag);
  const scaled = (clamped - deadzone) / (1 - deadzone);
  // Subtle quadratic curve for fine low-speed precision while preserving 1.0 peak
  const curved = scaled * (0.65 + 0.35 * scaled);
  return [(x / mag) * curved, (y / mag) * curved];
}

function detectLayout(id: string): GamepadLayout {
  const lower = id.toLowerCase();
  if (
    lower.includes('dualshock') ||
    lower.includes('dualsense') ||
    lower.includes('playstation') ||
    lower.includes('sony') ||
    lower.includes('054c')
  ) {
    return 'playstation';
  }
  if (
    lower.includes('xbox') ||
    lower.includes('xinput') ||
    lower.includes('microsoft') ||
    lower.includes('045e')
  ) {
    return 'xbox';
  }
  return 'generic';
}

function formatShortName(id: string, layout: GamepadLayout): string {
  const cleaned = id.replace(/\s*\([^)]*\)/g, '').trim();
  if (layout === 'playstation') {
    if (cleaned.toLowerCase().includes('dualsense')) return 'DualSense';
    if (cleaned.toLowerCase().includes('dualshock')) return 'DualShock';
    return 'PlayStation Pad';
  }
  if (layout === 'xbox') return 'Xbox Controller';
  return cleaned.length > 22 ? `${cleaned.slice(0, 20)}...` : cleaned || 'Gamepad';
}

export const GP_BTN = {
  A: 0, // Cross
  B: 1, // Circle
  X: 2, // Square
  Y: 3, // Triangle
  LB: 4, // L1
  RB: 5, // R1
  LT: 6, // L2
  RT: 7, // R2
  SELECT: 8, // View / Share / Back
  START: 9, // Menu / Options
  L3: 10,
  R3: 11,
  DPAD_UP: 12,
  DPAD_DOWN: 13,
  DPAD_LEFT: 14,
  DPAD_RIGHT: 15,
} as const;

export class GamepadManager {
  private prevButtons: boolean[] = new Array(18).fill(false);
  private state: GamepadState = {
    connected: false,
    name: null,
    shortName: null,
    layout: 'xbox',
    lx: 0,
    ly: 0,
    rx: 0,
    ry: 0,
    lt: 0,
    rt: 0,
    buttons: new Array(18).fill(false),
    justPressed: new Array(18).fill(false),
    justReleased: new Array(18).fill(false),
  };
  private activeIndex: number | null = null;

  public poll(): GamepadState {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads
      ? navigator.getGamepads()
      : [];

    let pad: Gamepad | null = null;
    if (this.activeIndex !== null && pads[this.activeIndex]?.connected) {
      pad = pads[this.activeIndex];
    } else {
      for (let i = 0; i < pads.length; i++) {
        const candidate = pads[i];
        if (candidate && candidate.connected) {
          pad = candidate;
          this.activeIndex = i;
          break;
        }
      }
    }

    if (!pad) {
      this.activeIndex = null;
      this.state.connected = false;
      this.state.name = null;
      this.state.shortName = null;
      this.state.lx = 0;
      this.state.ly = 0;
      this.state.rx = 0;
      this.state.ry = 0;
      this.state.lt = 0;
      this.state.rt = 0;
      for (let i = 0; i < this.state.buttons.length; i++) {
        this.state.buttons[i] = false;
        this.state.justPressed[i] = false;
        this.state.justReleased[i] = false;
        this.prevButtons[i] = false;
      }
      return this.state;
    }

    const layout = detectLayout(pad.id);
    this.state.connected = true;
    this.state.name = pad.id;
    this.state.shortName = formatShortName(pad.id, layout);
    this.state.layout = layout;

    const rawLx = pad.axes[0] ?? 0;
    const rawLy = pad.axes[1] ?? 0;
    const rawRx = pad.axes[2] ?? 0;
    const rawRy = pad.axes[3] ?? 0;

    const [lx, ly] = applyRadialDeadzone(rawLx, rawLy, 0.16);
    const [rx, ry] = applyRadialDeadzone(rawRx, rawRy, 0.16);
    this.state.lx = lx;
    this.state.ly = ly;
    this.state.rx = rx;
    this.state.ry = ry;

    const rawLt = pad.buttons[GP_BTN.LT]?.value ?? 0;
    const rawRt = pad.buttons[GP_BTN.RT]?.value ?? 0;
    this.state.lt = rawLt > 0.08 ? Math.min(1, (rawLt - 0.08) / 0.92) : 0;
    this.state.rt = rawRt > 0.08 ? Math.min(1, (rawRt - 0.08) / 0.92) : 0;

    for (let i = 0; i < this.state.buttons.length; i++) {
      const btn = pad.buttons[i];
      const pressed =
        i === GP_BTN.LT
          ? this.state.lt > 0.25
          : i === GP_BTN.RT
          ? this.state.rt > 0.25
          : !!(btn && (btn.pressed || btn.value > 0.5));
      this.state.justPressed[i] = pressed && !this.prevButtons[i];
      this.state.justReleased[i] = !pressed && this.prevButtons[i];
      this.state.buttons[i] = pressed;
      this.prevButtons[i] = pressed;
    }

    return this.state;
  }

  public getState(): GamepadState {
    return this.state;
  }

  public rumble(weakMagnitude: number, strongMagnitude: number, durationMs = 110) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads || this.activeIndex === null) {
      return;
    }
    const pad = navigator.getGamepads()[this.activeIndex];
    const actuator = (pad as Gamepad & {
      vibrationActuator?: {
        playEffect?: (
          type: string,
          params: {
            startDelay?: number;
            duration: number;
            weakMagnitude: number;
            strongMagnitude: number;
          }
        ) => Promise<string>;
      };
    } | null)?.vibrationActuator;

    if (actuator?.playEffect) {
      try {
        void actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        });
      } catch {
        // Ignore unsupported vibration errors
      }
    }
  }
}
