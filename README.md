# SignalSense — Real-Time Traffic Signal & Emergency Vehicle Simulator

A smart-city traffic control and emergency vehicle preemption simulator built for a **Data Structures & Algorithms (DSA) Hackathon**.

- **Simulation Engine & HTTP Server**: Written from scratch in **C11** (`gcc -std=c11 -Wall -Wextra`, zero external DS libraries, Mongoose embedded HTTP server).
- **Data Structures Implemented From Scratch**:
  1. **Linked-List FIFO Queue** (`queue.c/.h`) — per-lane waiting regular vehicles.
  2. **Fixed-Size Circular Queue** (`circular_queue.c/.h`) — 4-phase signal ring, 200-event log ring buffer, and 60-tick rolling metrics window.
  3. **Binary Min-Heap Priority Queue** (`priority_queue.c/.h`) — emergency vehicle approach queue ordered by `(priority, ETA, arrival_tick)` with starvation-preventing aging.
- **Control Center UI**: **React + Vite + Tailwind CSS + HTML5 Canvas + Recharts**.

---

## Architecture

```
+-------------------------------------------------------------------+
|                     Frontend (React + Vite)                       |
|  - HTML5 Canvas (1-4 Intersections, Cars, Sirens, Green Corridor) |
|  - Live DSA Visualizer (FIFO Linked List, Circular Ring, Min-Heap)|
|  - Metrics & Recharts | Fixed vs Smart Compare | Big-O Tab        |
+---------------------------------+---------------------------------+
                                  |  REST API (polls /api/state every 200ms)
                                  v
+-------------------------------------------------------------------+
|                C11 Backend (backend/signalsense)                  |
|  +------------------+   +--------------------------------------+  |
|  | Mongoose HTTP    |-->| Simulation Engine (simulation.c)     |  |
|  | Server (port     |   |  - Seeded xorshift32 RNG             |  |
|  | 8080, CORS)      |   |  - CircularQueue: Event Log (200)    |  |
|  +------------------+   |  - CircularQueue: Metrics Window (60)|  |
|                         +------------------+-------------------+  |
|                                            |                      |
|                         +------------------v-------------------+  |
|                         | Intersection Controller (1..4)       |  |
|                         |  - 4x Queue (N, E, S, W lanes)       |  |
|                         |  - 1x CircularQueue (Signal Ring)    |  |
|                         |  - 1x PriorityQueue (Emergency Heap) |  |
|                         +--------------------------------------+  |
+-------------------------------------------------------------------+
```

---

## Big-O Complexity Summary

| Data Structure | Operation | Time | Space | Role |
|---|---|---|---|---|
| **Linked-List Queue** | `queue_enqueue` | `O(1)` | `O(1)` | Append arriving vehicle to lane tail |
| **Linked-List Queue** | `queue_dequeue` | `O(1)` | `O(1)` | Release front vehicle on green signal |
| **Linked-List Queue** | `queue_peek` | `O(1)` | `O(1)` | Inspect oldest vehicle wait time for aging |
| **Linked-List Queue** | `queue_destroy` | `O(n)` | `O(1)` | Free all nodes cleanly |
| **Circular Queue** | `cq_enqueue` / `cq_overwrite` | `O(1)` | `O(1)` | Event log (200) & metrics window (60) |
| **Circular Queue** | `cq_rotate` | `O(1)` | `O(1)` | Rotate `NS_GREEN -> NS_YELLOW -> EW_GREEN -> EW_YELLOW` |
| **Circular Queue** | `cq_get_at` | `O(1)` | `O(1)` | Indexed read with `(head + i) % capacity` |
| **Binary Min-Heap** | `pq_push` (sift-up) | `O(log n)` | `O(1)` amort. | Insert emergency vehicle |
| **Binary Min-Heap** | `pq_pop` (sift-down) | `O(log n)` | `O(1)` | Remove cleared highest-priority vehicle |
| **Binary Min-Heap** | `pq_peek` | `O(1)` | `O(1)` | Check top emergency vehicle every tick |
| **Binary Min-Heap** | `pq_apply_aging` (Floyd) | `O(n)` | `O(1)` | Boost aged entries + bottom-up heapify |

---

## Build & Run

### Windows (MinGW GCC)
```bat
:: 1. Build & run unit tests + compile HTTP server
backend\build.bat

:: 2. Start C11 backend on http://localhost:8080
backend\signalsense.exe

:: 3. In another terminal, start the React frontend
cd frontend
npm install
npm run dev
```

### Linux / macOS
```bash
# 1. Build & run unit tests + compile HTTP server
cd backend
make all

# 2. Start C11 backend on http://localhost:8080
./signalsense

# 3. In another terminal, start the React frontend
cd ../frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## REST API Endpoints

- `GET /api/state` — Full snapshot (intersections, lanes, vehicles with x/y, lights, phaseRing, emergencyPQ, metricsHistory)
- `GET /api/metrics` — Aggregate metrics
- `GET /api/events` — Last 200 events from circular buffer
- `POST /api/sim/start` | `/pause` | `/reset` | `/step`
- `POST /api/config` — `{ arrivalRate, speed, numIntersections, seed, mode }`
- `POST /api/vehicle` — `{ intersection, lane, type }`
- `POST /api/emergency` — `{ intersection, lane, type }` (`ambulance`, `fire_truck`, `police`)
- `POST /api/scenario` — `{ name: "rush_hour" | "multi_ambulance" | "accident" | "night" }`
- `GET /api/compare` — Deterministic Fixed-Timer vs Smart Priority benchmark with identical seed

---

## Screenshots

> Add screenshots of the running control center here:
- `![3D WebGL Control Center](docs/screenshot-3d-live.png)`
- `![Monsoon Night Emergency Corridor](docs/screenshot-3d-monsoon.png)`
- `![Fixed vs Smart Benchmark](docs/screenshot-compare.png)`

---

## Keyboard Shortcuts

- `Space` — Start / Pause simulation
- `1` / `2` / `3` / `4` — Switch 3D camera (`Orbit`, `Top-down`, `Follow`, `Tour`)
- `E` — Spawn an Ambulance (`P0`) on the selected junction's West lane
- `ESC` — Skip / Stop Judge Demo Mode

---

## Hackathon Demo Script (2–3 Minutes)

You can click the **Run Judge Demo** button in the top bar for an automated 90-second walkthrough (with on-screen captions, skippable via `ESC`), or walk through manually:

1. **Show the Hero 3D WebGL Scene & Live KPIs**:
   - Point out the live KPI strip (`Avg wait`, `Throughput`, `Active emergencies`, `Preemptions`, `Emergency response`) and the 3D junctions (`J1`, `J2`) with varied towers, parks, bus stops, and street lamps.
   - Click **J1** in 3D to focus it in the collapsible **Data Structure Inspector** on the right.
2. **Demonstrate the 3 Data Structures Live**:
   - Point out the **Circular Queue** (`head` and `tail` pointers rotating across `NS_GREEN -> NS_YELLOW -> EW_GREEN -> EW_YELLOW`).
   - Point out the **FIFO Linked-List Queues** (`N`, `E`, `S`, `W`) growing/draining as lights change.
   - Select **West Lane** and click **Police**, then **Fire Truck**, then **Ambulance** (or press `E`):
     - Watch the **Binary Min-Heap** tree & array reorder in real time so `Ambulance (P0)` rises to index `[0]` ahead of `Fire Truck (P1)` and `Police (P2)`.
     - Watch the top **Emergency Alert Banner** appear, J1 pulse with an animated **Green Corridor** chevron strip, and the camera switch to **Follow** mode.
3. **Demonstrate Seasons & Scenarios**:
   - Switch the weather dropdown to **Monsoon** to show animated 3D rain and wet reflective asphalt, or click **Rush Hour** to trigger adaptive green extension and aging boosts.
4. **Show Quantitative Impact**:
   - Switch to **Fixed vs Smart** and click **Run benchmark** to show the animated hero reduction in Emergency Response Time and Throughput with the exact same RNG seed.
   - Switch to **Metrics** to export a CSV/JSON run report, and **Big-O analysis** to wrap up the DSA justification.
