import { useEffect, useRef } from 'react';

export const JUNCTION_CENTERS = [
  [-22, -22], // J1 (id 0)
  [22, -22],  // J2 (id 1)
  [-22, 22],  // J3 (id 2)
  [22, 22],   // J4 (id 3)
];

export const SCALE_TO_WORLD = 0.22;

export function laneToRotationY(lane) {
  switch (lane) {
    case 'N': return 0;
    case 'S': return Math.PI;
    case 'W': return Math.PI / 2;
    case 'E': return -Math.PI / 2;
    default: return 0;
  }
}

function vehicleHalfLength(type) {
  if (type === 'fire_truck') return 1.65;
  if (type === 'ambulance') return 1.38;
  if (type === 'police') return 1.2;
  return 1.05;
}

function getLaneOffset(v, dir) {
  switch (dir) {
    case 'N': return -v.y * SCALE_TO_WORLD;
    case 'S': return v.y * SCALE_TO_WORLD;
    case 'W': return -v.x * SCALE_TO_WORLD;
    case 'E': return v.x * SCALE_TO_WORLD;
    default: return 0;
  }
}

function setLaneOffset(v, dir, offsetWorld) {
  const backendVal = offsetWorld / SCALE_TO_WORLD;
  const copy = { ...v };
  if (dir === 'N') copy.y = -backendVal;
  else if (dir === 'S') copy.y = backendVal;
  else if (dir === 'W') copy.x = -backendVal;
  else if (dir === 'E') copy.x = backendVal;
  return copy;
}

/**
 * Maintains a smooth 60fps interpolation map of all vehicles across backend ticks.
 * Enforces physical bumper-to-bumper separation per lane so regular and emergency
 * vehicles never overlap.
 */
export function useVehicleInterpolation(state) {
  const vehiclesRef = useRef(new Map());

  useEffect(() => {
    if (!state || !state.intersections) return;
    const seenIds = new Set();
    const map = vehiclesRef.current;

    state.intersections.forEach((inter) => {
      const [cx, cz] = JUNCTION_CENTERS[inter.id] || [0, 0];

      const ingest = (v, isEmergency, isCrossing) => {
        seenIds.add(v.id);
        const tx = cx + v.x * SCALE_TO_WORLD;
        const tz = cz + v.y * SCALE_TO_WORLD;
        const rotY = laneToRotationY(v.lane);

        const existing = map.get(v.id);
        if (existing) {
          existing.tx = tx;
          existing.tz = tz;
          existing.rotY = rotY;
          existing.type = v.type;
          existing.lane = v.lane;
          existing.priority = v.effectivePriority ?? v.priority ?? 10;
          existing.etaTicks = v.etaTicks ?? 0;
          existing.isEmergency = isEmergency;
          existing.isCrossing = isCrossing;
          existing.interId = inter.id;
        } else {
          map.set(v.id, {
            id: v.id,
            x: tx,
            z: tz,
            tx,
            tz,
            rotY,
            curRotY: rotY,
            type: v.type,
            lane: v.lane,
            priority: v.effectivePriority ?? v.priority ?? 10,
            etaTicks: v.etaTicks ?? 0,
            isEmergency,
            isCrossing,
            interId: inter.id,
          });
        }
      };

      // Group all approaching/queued vehicles per lane and enforce physical separation
      const emergByLane = { N: [], E: [], S: [], W: [] };
      (inter.emergencyPQ?.items || []).forEach((v) => {
        if (emergByLane[v.lane]) emergByLane[v.lane].push({ v, isEmergency: true });
      });

      ['N', 'E', 'S', 'W'].forEach((dir) => {
        const combined = [
          ...emergByLane[dir],
          ...(inter.lanes?.[dir] || []).map((v) => ({ v, isEmergency: false })),
        ];

        // Sort front-to-back (smallest offset from junction center first)
        combined.sort((a, b) => getLaneOffset(a.v, dir) - getLaneOffset(b.v, dir));

        let minAllowedBack = -Infinity;
        const GAP = 1.05;
        combined.forEach((item) => {
          const halfLen = vehicleHalfLength(item.v.type);
          let offset = getLaneOffset(item.v, dir);
          const minCenter = minAllowedBack + GAP + halfLen;
          if (offset < minCenter) {
            offset = minCenter;
          }
          minAllowedBack = offset + halfLen;
          ingest(setLaneOffset(item.v, dir, offset), item.isEmergency, false);
        });
      });

      (inter.crossing || []).forEach((v) => {
        const isEm = v.type === 'ambulance' || v.type === 'fire_truck' || v.type === 'police';
        ingest(v, isEm, true);
      });
    });

    for (const id of map.keys()) {
      if (!seenIds.has(id)) {
        map.delete(id);
      }
    }
  }, [state]);

  return vehiclesRef;
}
