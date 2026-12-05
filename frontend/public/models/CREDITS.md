# 3D Vehicle Models & Licenses

SignalSense attempts to load optional `.glb` models (with Draco compression support) from `/public/models/`:
- `car.glb`
- `bus.glb`
- `truck.glb`
- `ambulance.glb`
- `fire_truck.glb`
- `police.glb`

If any `.glb` file is absent, the 3D engine automatically falls back to built-in procedural low-poly Three.js meshes (zero external assets required).

If you add third-party CC0 / CC-BY `.glb` models here (e.g. from Kenney Car Kit, Quaternius, or Poly Pizza), record their author and license below:
- Procedural fallback meshes: Original SignalSense geometry (MIT / Hackathon project).
