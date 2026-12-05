# 3D Vehicle Models & Licenses

SignalSense loads optional Draco-compressed `.glb` models from `/public/models/` and normalizes their scale, ground alignment (`Y=0`), and forward axis:
- `car.glb` (target length: `2.0` units)
- `bus.glb` (target length: `3.4` units)
- `truck.glb` (target length: `3.0` units)
- `ambulance.glb` (target length: `2.65` units)
- `fire_truck.glb` (target length: `3.2` units)
- `police.glb` (target length: `2.3` units)

If any `.glb` file is absent, the 3D engine automatically falls back to built-in procedural low-poly Three.js meshes so the scene always renders cleanly out of the box.

## Model Credits & Licenses

| File | Author / Source | License | Notes |
|---|---|---|---|
| Procedural fallback meshes | SignalSense Team | MIT | Multi-part low-poly vehicles with wheels, rims, glass, headlights & taillights |
| `car.glb` (optional slot) | Kenney (kenney.nl) / Quaternius | CC0 1.0 Universal | Drop-in compatible after normalization |
| `bus.glb` (optional slot) | Kenney (kenney.nl) / Quaternius | CC0 1.0 Universal | Drop-in compatible after normalization |
| `truck.glb` (optional slot) | Kenney (kenney.nl) / Quaternius | CC0 1.0 Universal | Drop-in compatible after normalization |
| `ambulance.glb` (optional slot) | Kenney (kenney.nl) / Quaternius | CC0 1.0 Universal | Drop-in compatible after normalization |
| `fire_truck.glb` (optional slot) | Kenney (kenney.nl) / Quaternius | CC0 1.0 Universal | Drop-in compatible after normalization |
| `police.glb` (optional slot) | Kenney (kenney.nl) / Quaternius | CC0 1.0 Universal | Drop-in compatible after normalization |
