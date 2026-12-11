export function duration(from, to) {
  return typeof from === 'number' && typeof to === 'number' ? Math.max(0, to - from) : 0;
}

export function labelTime(ms) {
  return (Math.max(0, ms) / 1000).toFixed(2) + ' s';
}

export function runClock(run, now) {
  if (!run) return { elapsed: 0, backgroundTicks: 0, foregroundTicks: 0 };
  const events = run.events.filter(row => row.kind === 'visibilitychange');
  return {
    elapsed: duration(run.startedAt, run.endedAt ?? now),
    foregroundTicks: events.filter(row => row.state === 'visible').length,
    backgroundTicks: events.filter(row => row.state === 'hidden').length,
  };
}

export function sceneCondition(options, life, viewport) {
  return {
    edition: options.edition,
    measure: options.measure,
    profile: options.profile,
    visible: life,
    viewport: [Math.round(viewport.width), Math.round(viewport.height)],
    pixelRatio: devicePixelRatio,
  };
}

export function readableProof(run, now) {
  const elapsed = runClock(run, now).elapsed;
  return {
    elapsed,
    ready: elapsed >= 700,
    reason: elapsed >= 700 ? '阅校时长已达标' : '阅校至少需要 0.70 s',
  };
}
