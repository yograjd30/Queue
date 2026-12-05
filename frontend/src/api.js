const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

export const api = {
  getState: () => request('/state'),
  getMetrics: () => request('/metrics'),
  getEvents: () => request('/events'),
  startSim: () => request('/sim/start', { method: 'POST' }),
  pauseSim: () => request('/sim/pause', { method: 'POST' }),
  resetSim: () => request('/sim/reset', { method: 'POST' }),
  stepSim: () => request('/sim/step', { method: 'POST' }),
  updateConfig: (cfg) => request('/config', { method: 'POST', body: JSON.stringify(cfg) }),
  spawnVehicle: (intersection, lane, type = 'regular') =>
    request('/vehicle', { method: 'POST', body: JSON.stringify({ intersection, lane, type }) }),
  spawnEmergency: (intersection, lane, type = 'ambulance') =>
    request('/emergency', { method: 'POST', body: JSON.stringify({ intersection, lane, type }) }),
  applyScenario: (name) =>
    request('/scenario', { method: 'POST', body: JSON.stringify({ name }) }),
  compareModes: () => request('/compare'),
};
