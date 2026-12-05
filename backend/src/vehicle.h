#ifndef VEHICLE_H
#define VEHICLE_H

#include <stdint.h>

typedef enum {
    VEH_REGULAR = 0,
    VEH_AMBULANCE = 1,
    VEH_FIRE_TRUCK = 2,
    VEH_POLICE = 3
} VehicleType;

typedef enum {
    LANE_NORTH = 0,
    LANE_EAST = 1,
    LANE_SOUTH = 2,
    LANE_WEST = 3,
    NUM_LANES = 4
} LaneDir;

typedef struct {
    uint32_t id;
    VehicleType type;
    int intersection_id;
    LaneDir lane;
    int priority;          /* 0=Ambulance, 1=Fire Truck, 2=Police, 10=Regular */
    uint32_t arrival_tick;
    uint32_t enter_tick;   /* Tick when vehicle entered/crossed intersection */
    float x;
    float y;
    float speed;
    float eta_ticks;       /* Estimated ticks to reach stop line */
    int target_intersection; /* Next intersection ID for corridor, -1 if none */
    int cleared;           /* 1 if cleared intersection, 0 otherwise */
    uint32_t last_aged_tick;
} Vehicle;

static inline int vehicle_base_priority(VehicleType type) {
    switch (type) {
        case VEH_AMBULANCE:  return 0;
        case VEH_FIRE_TRUCK: return 1;
        case VEH_POLICE:     return 2;
        case VEH_REGULAR:
        default:             return 10;
    }
}

static inline const char *vehicle_type_str(VehicleType type) {
    switch (type) {
        case VEH_AMBULANCE:  return "ambulance";
        case VEH_FIRE_TRUCK: return "fire_truck";
        case VEH_POLICE:     return "police";
        case VEH_REGULAR:
        default:             return "regular";
    }
}

static inline const char *lane_dir_str(LaneDir lane) {
    switch (lane) {
        case LANE_NORTH: return "N";
        case LANE_EAST:  return "E";
        case LANE_SOUTH: return "S";
        case LANE_WEST:  return "W";
        default:         return "?";
    }
}

static inline int vehicle_is_emergency(VehicleType type) {
    return type == VEH_AMBULANCE || type == VEH_FIRE_TRUCK || type == VEH_POLICE;
}

#endif /* VEHICLE_H */
