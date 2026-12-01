/**
 * Advance triggers. Practice mode only listens to AdvanceCommands; it does not care whether a
 * command came from a tap, the keyboard, or (later) a voice recognizer. To add voice "next",
 * implement AdvanceSource and register it in Practice alongside the existing sources.
 */
export type AdvanceCommand = 'next' | 'back' | 'repeat' | 'toggle';

export type Dispatch = (cmd: AdvanceCommand) => void;

export interface AdvanceSource {
  readonly name: string;
  start(dispatch: Dispatch): void;
  stop(): void;
}

/** On-screen controls: tap area and buttons call `emit`. */
export class TouchSource implements AdvanceSource {
  readonly name = 'touch';
  private dispatch: Dispatch | null = null;
  start(dispatch: Dispatch) {
    this.dispatch = dispatch;
  }
  stop() {
    this.dispatch = null;
  }
  emit(cmd: AdvanceCommand) {
    this.dispatch?.(cmd);
  }
}

/** Hardware keyboard (iPad keyboards, Bluetooth page turners that send arrow keys). */
export class KeyboardSource implements AdvanceSource {
  readonly name = 'keyboard';
  private handler: (e: KeyboardEvent) => void = () => {};
  start(dispatch: Dispatch) {
    this.handler = (e: KeyboardEvent) => {
      const map: Record<string, AdvanceCommand> = {
        ArrowRight: 'next',
        PageDown: 'next',
        Enter: 'next',
        ArrowLeft: 'back',
        PageUp: 'back',
        r: 'repeat',
        ' ': 'toggle'
      };
      const cmd = map[e.key];
      if (cmd) {
        e.preventDefault();
        dispatch(cmd);
      }
    };
    window.addEventListener('keydown', this.handler);
  }
  stop() {
    window.removeEventListener('keydown', this.handler);
  }
}
