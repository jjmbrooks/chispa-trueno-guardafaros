// Política informada: usa solo la observación pública (fase del polo respecto a la bobina).
export function chooseAction({ observation, legal }) {
  const ids = legal.map((a) => a.id);
  if (ids.includes('next')) return 'next';
  if (ids.includes('retry')) return 'retry';
  const up = ids.find((id) => id.startsWith('up-'));
  if (up) return up;
  if (!ids.includes('act')) return 'wait';
  const { speed, phase } = observation;
  if (speed < 0.0016) return 'act';
  return Math.abs(phase) <= 0.015 ? 'act' : 'wait';
}
