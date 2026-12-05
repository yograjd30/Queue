#ifndef INTERSECTION_H
#define INTERSECTION_H

#include <stdbool.h>
#include <stdint.h>
#include "queue.h"
#include "circular_queue.h"
#include "priority_queue.h"
#include "vehicle.h"

#define TICKS_PER_SEC         5
#define MIN_GREEN_TICKS       (5 * TICKS_PER_SEC)   /* 25 ticks = 5s */
#define MAX_GREEN_TICKS       (30 * TICKS_PER_SEC)  /* 150 ticks = 30s */
#define FIXED_GREEN_TICKS     (15 * TICKS_PER_SEC)  /* 75 ticks = 15s */
#define YELLOW_TICKS          (3 * TICKS_PER_SEC)   /* 15 ticks = 3s */
#define ALL_RED_TICKS         (1 * TICKS_PER_SEC)   /* 5 ticks = 1s */
#define MAX_PREEMPT_TICKS     (20 * TICKS_PER_SEC)  /* 100 ticks = 20s */
#define RECOVERY_TICKS        (5 * TICKS_PER_SEC)   /* 25 ticks = 5s */
#define STARVATION_AGE_TICKS  (25 * TICKS_PER_SEC)  /* 125 ticks = 25s */
#define DETECTION_RANGE_TICKS 35.0f                 /* 7s lookahead */

#define MAX_CROSSING_VEHICLES 16
#define MAX_LANE_CAPACITY     12
#define STOP_LINE_DIST        22.0f
#define SPAWN_DIST            95.0f
#define EXIT_DIST             105.0f

typedef enum {
    PHASE_NS_GREEN = 0,
    PHASE_NS_YELLOW = 1,
    PHASE_EW_GREEN = 2,
    PHASE_EW_YELLOW = 3
} SignalPhase;

typedef enum {
    LIGHT_RED = 0,
    LIGHT_YELLOW = 1,
    LIGHT_GREEN = 2
} LightState;

typedef enum {
    SIM_MODE_SMART = 0,
    SIM_MODE_FIXED = 1
} SimMode;

typedef struct {
    int id;
    /* 4 FIFO Queues: one per lane (N, E, S, W) */
    Queue lanes[NUM_LANES];
    /* 1 Circular Queue: 4-phase signal ring */
    CircularQueue phase_ring;
    /* 1 Binary Min-Heap Priority Queue: emergency vehicles approaching */
    PriorityQueue emergency_pq;

    /* Signal controller state */
    SignalPhase current_phase;
    uint32_t phase_elapsed_ticks;
    uint32_t phase_target_ticks;
    uint32_t all_red_remaining;

    /* Preemption & safeguard state */
    bool preempt_active;
    LaneDir preempt_lane;
    uint32_t preempt_emergency_id;
    uint32_t preempt_elapsed_ticks;
    uint32_t recovery_remaining;
    bool pending_preempt_switch;
    SignalPhase resume_phase;
    bool recovery_pending_resume;
    bool corridor_preclear;
    LaneDir corridor_lane;

    /* Starvation / aging & bounded capacity tracking per lane */
    int lane_age_boost[NUM_LANES];
    uint32_t last_starvation_log_tick[NUM_LANES];
    bool lane_full[NUM_LANES];
    uint32_t last_spillback_log_tick[NUM_LANES];

    /* Vehicles currently crossing the intersection box (for smooth animation) */
    Vehicle crossing[MAX_CROSSING_VEHICLES];
    int crossing_count;

    /* Last queue operation & decision explanation for DSA visualizer */
    char last_queue_op[32];
    int last_queue_lane;
    char last_decision[160];
} Intersection;

static inline const char *phase_str(SignalPhase p) {
    switch (p) {
        case PHASE_NS_GREEN:  return "NS_GREEN";
        case PHASE_NS_YELLOW: return "NS_YELLOW";
        case PHASE_EW_GREEN:  return "EW_GREEN";
        case PHASE_EW_YELLOW: return "EW_YELLOW";
        default:              return "UNKNOWN";
    }
}

static inline const char *light_state_str(LightState l) {
    switch (l) {
        case LIGHT_GREEN:  return "green";
        case LIGHT_YELLOW: return "yellow";
        case LIGHT_RED:
        default:           return "red";
    }
}

/* Initialize intersection with its 4 lane queues, phase ring, and emergency PQ. */
bool intersection_init(Intersection *inter, int id);

/* Free all memory owned by the intersection. */
void intersection_destroy(Intersection *inter);

/* Reset queues and signal state without reallocating structures. */
void intersection_reset(Intersection *inter);

/* Get current light state for a specific lane (respects all-red clearance). */
LightState intersection_get_lane_light(const Intersection *inter, LaneDir lane);

/* Compute adaptive green duration based on queue lengths and aging. */
uint32_t intersection_compute_green_ticks(const Intersection *inter, SignalPhase phase, SimMode mode);

/* Enqueue a regular vehicle into its lane FIFO queue. */
bool intersection_enqueue_regular(Intersection *inter, Vehicle v);

/* Push an emergency vehicle into the min-heap priority queue. */
bool intersection_push_emergency(Intersection *inter, Vehicle v);

#endif /* INTERSECTION_H */
