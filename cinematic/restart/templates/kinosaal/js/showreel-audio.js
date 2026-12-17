// MASCHINE OS showreel sound (original code). The upstream CinemaAudio places the film's two channels
// on speakers behind the screen; there is no film file here, so a quiet synthesized pad is the source.
// Everything else (3D speakers, room echo, listener = camera, mute) is the unchanged upstream class.
import { CinemaAudio } from './audio.js';
import { SCREEN, SCREEN_CENTER } from './layout.js';

const CHORD = [110, 164.81, 220, 277.18]; // A2, E3, A3, C#4

export class ShowreelAudio extends CinemaAudio {
  async start() {
    if (this.context) return this.context.resume();
    const context = (this.context = new AudioContext());
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.18;
    CHORD.forEach((frequency, i) => {
      const osc = new OscillatorNode(context, { type: i % 2 ? 'triangle' : 'sine', frequency });
      const level = new GainNode(context, { gain: 0.25 / (i + 1) });
      const lfo = new OscillatorNode(context, { frequency: 0.07 + i * 0.03 });
      const depth = new GainNode(context, { gain: 0.08 / (i + 1) });
      lfo.connect(depth).connect(level.gain);
      const panner = new PannerNode(context, {
        panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 9, rolloffFactor: 0.5,
        positionX: (i % 2 ? 1 : -1) * SCREEN.width * 0.3, positionY: SCREEN_CENTER.y, positionZ: 0.3,
      });
      osc.connect(level).connect(panner).connect(this.master);
      osc.start(); lfo.start();
    });
    const echo = context.createConvolver();
    echo.buffer = this.roomResponse(context);
    const wet = context.createGain();
    wet.gain.value = 0.16;
    this.master.connect(context.destination);
    this.master.connect(echo).connect(wet).connect(context.destination);
    await context.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.18, this.context.currentTime, 0.05);
  }

  // The pad follows the film: silent while paused or stopped.
  sync(playing) {
    if (!this.context) return;
    if (playing) this.context.resume(); else this.context.suspend();
  }
}
