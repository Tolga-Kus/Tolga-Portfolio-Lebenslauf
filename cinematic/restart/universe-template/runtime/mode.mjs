// Decides how much of the universe scene a device gets. Pure, so it is unit-tested in Node.
// static: CSS poster only (reduced motion, data saver, weak device, no WebGL, ?static)
// lite:   WebGL at 1x pixel ratio, 30 fps, fewer stars (phones, small screens)
// full:   WebGL at up to 1.75x pixel ratio, 60 fps
export const BUDGET = Object.freeze({ liteMaxWidth: 760, minCores: 4, minMemoryGb: 4, liteFps: 30, fullFps: 60, fullMaxDpr: 1.75 });

export function universeMode({ reduced = false, saveData = false, cores = 8, memory = 8, webgl = true, forcedStatic = false, width = 1440 } = {}) {
  if (forcedStatic || reduced || saveData || !webgl) return 'static';
  if (cores < BUDGET.minCores || memory < BUDGET.minMemoryGb) return 'static';
  return width <= BUDGET.liteMaxWidth ? 'lite' : 'full';
}

export function frameBudget(mode, devicePixelRatio = 1) {
  if (mode === 'static') return null;
  return mode === 'lite'
    ? { dpr: 1, fps: BUDGET.liteFps, starLayers: 1 }
    : { dpr: Math.min(BUDGET.fullMaxDpr, Math.max(1, devicePixelRatio)), fps: BUDGET.fullFps, starLayers: 2 };
}
