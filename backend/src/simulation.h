#ifndef SIMULATION_H
#define SIMULATION_H

#include <stdbool.h>
#include <stdint.h>
#include "intersection.h"
#include "circular_queue.h"

#define MAX_INTERSECTIONS       4
#define EVENT_LOG_CAPACITY      200
#define METRICS_WINDOW_CAPACITY 60

typedef struct {
    uint32_t tick;
    char category[24];  /* "signal", "preempt", "spawn", "starvation", "corridor", "scenario" */
    int intersection_id;
    char message[128];
} SimEvent;

typedef struct {
    uint32_t tick;
    float avg_wait_sec;
    float throughput_per_min;
    int max_queue_len;
    float avg_emergency_sec;
    int active_emergencies;
} TickMetric;

typedef struct {
    float arrival_rate;      /* Vehicles per second across system (0.2 .. 6.0) */
    float speed;             /* Playback speed multiplier (0.5 .. 5.0) */
    int num_intersections;   /* 1 .. 4 */
    uint32_t seed;
    SimMode mode;            /* SIM_MODE_SMART or SIM_MODE_FIXED */
} SimConfig;

typedef struct {
    uint32_t total_spawned;
    uint32_t total_cleared;
    uint64_t total_wait_ticks;
    uint32_t max_queue_length;
    uint32_t emergency_cleared;
    uint64_t emergency_response_ticks;
    uint32_t preemption_count;
    uint32_t starvation_events;
    uint32_t spillback_events;
    uint32_t disrupted_vehicles;
    float avg_wait_sec;
    float avg_emergency_response_sec;
    float throughput_per_min;
} SimMetrics;

typedef struct {
    Intersection intersections[MAX_INTERSECTIONS];
    SimConfig config;
    SimMetrics metrics;

    CircularQueue event_log;       /* Capacity 200 */
    CircularQueue metrics_window;  /* Capacity 60 */

    bool running;
    uint32_t tick;
    uint32_t next_vehicle_id;
    uint32_t rng_state;

    /* For accident scenario: blocked lane (-1 if none) */
    int blocked_intersection;
    int blocked_lane;
} Simulation;

/* Initialize simulation with default config. */
bool sim_init(Simulation *sim, SimConfig cfg);

/* Free all simulation resources. */
void sim_destroy(Simulation *sim);

/* Reset simulation state with current config (re-seeds RNG). */
void sim_reset(Simulation *sim);

/* Advance simulation by 1 tick. */
void sim_step(Simulation *sim);

/* Manually spawn a regular or emergency vehicle. */
bool sim_spawn_vehicle(Simulation *sim, int intersection_id, LaneDir lane, VehicleType type);

/* Apply a named scenario preset ("rush_hour", "multi_ambulance", "accident", "night"). */
bool sim_apply_scenario(Simulation *sim, const char *name);

/* Run deterministic comparison: Fixed-Timer vs Smart Controller with identical seed. */
void sim_compare(uint32_t seed, int num_intersections, float arrival_rate, uint32_t ticks,
                 SimMetrics *out_fixed, SimMetrics *out_smart);

/* Run multi-seed comparison with scripted emergencies at fixed ticks. */
void sim_compare_multi(const uint32_t *seeds, int num_seeds, int num_intersections,
                       float arrival_rate, uint32_t ticks,
                       SimMetrics *out_fixed, SimMetrics *out_smart);

#endif /* SIMULATION_H */
