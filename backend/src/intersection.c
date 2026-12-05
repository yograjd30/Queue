#include "intersection.h"
#include <stdio.h>
#include <string.h>

static void init_phase_ring(CircularQueue *ring) {
    cq_clear(ring);
    SignalPhase phases[4] = {
        PHASE_NS_GREEN,
        PHASE_NS_YELLOW,
        PHASE_EW_GREEN,
        PHASE_EW_YELLOW
    };
    for (int i = 0; i < 4; i++) {
        cq_enqueue(ring, &phases[i]);
    }
}

static void position_vehicle_in_lane(Vehicle *v, size_t queue_pos) {
    float offset = STOP_LINE_DIST + 9.0f + (float)queue_pos * 15.0f;
    if (offset > SPAWN_DIST) offset = SPAWN_DIST;
    switch (v->lane) {
        case LANE_NORTH: v->x = -8.0f; v->y = -offset; break;
        case LANE_SOUTH: v->x =  8.0f; v->y =  offset; break;
        case LANE_WEST:  v->x = -offset; v->y =  8.0f; break;
        case LANE_EAST:  v->x =  offset; v->y = -8.0f; break;
        default: break;
    }
}

bool intersection_init(Intersection *inter, int id) {
    if (!inter) return false;
    memset(inter, 0, sizeof(*inter));
    inter->id = id;

    for (int i = 0; i < NUM_LANES; i++) {
        queue_init(&inter->lanes[i]);
    }
    if (!cq_init(&inter->phase_ring, 4, sizeof(SignalPhase))) {
        intersection_destroy(inter);
        return false;
    }
    if (!pq_init(&inter->emergency_pq, 16)) {
        intersection_destroy(inter);
        return false;
    }

    intersection_reset(inter);
    return true;
}

void intersection_destroy(Intersection *inter) {
    if (!inter) return;
    for (int i = 0; i < NUM_LANES; i++) {
        queue_destroy(&inter->lanes[i]);
    }
    cq_destroy(&inter->phase_ring);
    pq_destroy(&inter->emergency_pq);
}

void intersection_reset(Intersection *inter) {
    if (!inter) return;
    for (int i = 0; i < NUM_LANES; i++) {
        queue_destroy(&inter->lanes[i]);
        queue_init(&inter->lanes[i]);
        inter->lane_age_boost[i] = 0;
        inter->last_starvation_log_tick[i] = 0;
        inter->lane_full[i] = false;
        inter->last_spillback_log_tick[i] = 0;
    }
    init_phase_ring(&inter->phase_ring);
    pq_clear(&inter->emergency_pq);

    inter->current_phase = PHASE_NS_GREEN;
    inter->phase_elapsed_ticks = 0;
    inter->phase_target_ticks = MIN_GREEN_TICKS;
    inter->all_red_remaining = 0;

    inter->preempt_active = false;
    inter->preempt_lane = LANE_NORTH;
    inter->preempt_emergency_id = 0;
    inter->preempt_elapsed_ticks = 0;
    inter->recovery_remaining = 0;
    inter->pending_preempt_switch = false;
    inter->resume_phase = PHASE_NS_GREEN;
    inter->recovery_pending_resume = false;
    inter->corridor_preclear = false;
    inter->corridor_lane = LANE_WEST;

    inter->crossing_count = 0;
    snprintf(inter->last_queue_op, sizeof(inter->last_queue_op), "init");
    inter->last_queue_lane = -1;
    snprintf(inter->last_decision, sizeof(inter->last_decision), "Initialized NS_GREEN");
}

LightState intersection_get_lane_light(const Intersection *inter, LaneDir lane) {
    if (!inter) return LIGHT_RED;
    if (inter->all_red_remaining > 0) {
        return LIGHT_RED;
    }
    bool is_ns = (lane == LANE_NORTH || lane == LANE_SOUTH);
    switch (inter->current_phase) {
        case PHASE_NS_GREEN:  return is_ns ? LIGHT_GREEN : LIGHT_RED;
        case PHASE_NS_YELLOW: return is_ns ? LIGHT_YELLOW : LIGHT_RED;
        case PHASE_EW_GREEN:  return is_ns ? LIGHT_RED : LIGHT_GREEN;
        case PHASE_EW_YELLOW: return is_ns ? LIGHT_RED : LIGHT_YELLOW;
        default:              return LIGHT_RED;
    }
}

uint32_t intersection_compute_green_ticks(const Intersection *inter, SignalPhase phase, SimMode mode) {
    if (mode == SIM_MODE_FIXED) {
        return FIXED_GREEN_TICKS;
    }
    size_t q_len = 0;
    int boost = 0;
    if (phase == PHASE_NS_GREEN) {
        size_t n = queue_size(&inter->lanes[LANE_NORTH]);
        size_t s = queue_size(&inter->lanes[LANE_SOUTH]);
        q_len = (n > s) ? n : s;
        boost = inter->lane_age_boost[LANE_NORTH] + inter->lane_age_boost[LANE_SOUTH];
    } else if (phase == PHASE_EW_GREEN) {
        size_t e = queue_size(&inter->lanes[LANE_EAST]);
        size_t w = queue_size(&inter->lanes[LANE_WEST]);
        q_len = (e > w) ? e : w;
        boost = inter->lane_age_boost[LANE_EAST] + inter->lane_age_boost[LANE_WEST];
    } else {
        return YELLOW_TICKS;
    }

    /* Adaptive: base 5s (25 ticks) + 1.5s (7 ticks) per queued car + aging boost + recovery boost */
    uint32_t recovery_bonus = (inter->recovery_remaining > 0) ? 35 : 0;
    uint32_t ticks = MIN_GREEN_TICKS + (uint32_t)(q_len * 7) + (uint32_t)(boost * 15) + recovery_bonus;
    if (ticks < MIN_GREEN_TICKS) ticks = MIN_GREEN_TICKS;
    if (ticks > MAX_GREEN_TICKS) ticks = MAX_GREEN_TICKS;
    return ticks;
}

bool intersection_enqueue_regular(Intersection *inter, Vehicle v) {
    if (!inter || v.lane < 0 || v.lane >= NUM_LANES) return false;
    size_t pos = queue_size(&inter->lanes[v.lane]);
    if (pos >= MAX_LANE_CAPACITY) {
        inter->lane_full[v.lane] = true;
        return false;
    }
    inter->lane_full[v.lane] = false;
    position_vehicle_in_lane(&v, pos);
    if (!queue_enqueue(&inter->lanes[v.lane], v)) {
        return false;
    }
    snprintf(inter->last_queue_op, sizeof(inter->last_queue_op), "enqueue");
    inter->last_queue_lane = (int)v.lane;
    return true;
}

bool intersection_push_emergency(Intersection *inter, Vehicle v) {
    if (!inter || v.lane < 0 || v.lane >= NUM_LANES) return false;
    /* Place emergency vehicle at spawn distance on its lane */
    switch (v.lane) {
        case LANE_NORTH: v.x = -8.0f; v.y = -SPAWN_DIST; break;
        case LANE_SOUTH: v.x =  8.0f; v.y =  SPAWN_DIST; break;
        case LANE_WEST:  v.x = -SPAWN_DIST; v.y =  8.0f; break;
        case LANE_EAST:  v.x =  SPAWN_DIST; v.y = -8.0f; break;
        default: break;
    }
    v.speed = 2.4f;
    v.eta_ticks = (SPAWN_DIST - STOP_LINE_DIST) / v.speed;
    return pq_push(&inter->emergency_pq, v);
}
