#include "simulation.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

static uint32_t rng_next(Simulation *sim) {
    uint32_t x = sim->rng_state;
    if (x == 0) x = 0x12345678u;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    sim->rng_state = x;
    return x;
}

static float rng_float(Simulation *sim) {
    return (float)(rng_next(sim) & 0x00FFFFFFu) / (float)0x01000000u;
}

static void log_event(Simulation *sim, const char *category, int inter_id, const char *msg) {
    SimEvent ev;
    ev.tick = sim->tick;
    snprintf(ev.category, sizeof(ev.category), "%s", category);
    ev.intersection_id = inter_id;
    snprintf(ev.message, sizeof(ev.message), "%s", msg);
    cq_enqueue_overwrite(&sim->event_log, &ev);
}

static void advance_phase_ring(Simulation *sim, Intersection *inter, const char *reason) {
    SignalPhase old_front;
    cq_rotate(&inter->phase_ring, &old_front);
    SignalPhase next_phase;
    cq_peek(&inter->phase_ring, &next_phase);

    inter->current_phase = next_phase;
    inter->phase_elapsed_ticks = 0;

    /* All-red clearance whenever transitioning from yellow to green */
    if (next_phase == PHASE_NS_GREEN || next_phase == PHASE_EW_GREEN) {
        inter->all_red_remaining = ALL_RED_TICKS;
        inter->phase_target_ticks = intersection_compute_green_ticks(inter, next_phase, sim->config.mode);
    } else {
        inter->all_red_remaining = 0;
        inter->phase_target_ticks = YELLOW_TICKS;
    }

    char msg[128];
    snprintf(msg, sizeof(msg), "J%d phase -> %s (%s)", inter->id + 1, phase_str(next_phase), reason);
    log_event(sim, "signal", inter->id, msg);
}

static bool phase_matches_lane(SignalPhase phase, LaneDir lane) {
    if (lane == LANE_NORTH || lane == LANE_SOUTH) {
        return phase == PHASE_NS_GREEN;
    }
    return phase == PHASE_EW_GREEN;
}

static bool phase_is_yellow(SignalPhase phase) {
    return phase == PHASE_NS_YELLOW || phase == PHASE_EW_YELLOW;
}

static void add_crossing_vehicle(Intersection *inter, Vehicle v) {
    if (inter->crossing_count >= MAX_CROSSING_VEHICLES) {
        /* Shift out oldest if full */
        for (int i = 1; i < inter->crossing_count; i++) {
            inter->crossing[i - 1] = inter->crossing[i];
        }
        inter->crossing_count--;
    }
    v.speed = vehicle_is_emergency(v.type) ? 2.8f : 2.0f;
    inter->crossing[inter->crossing_count++] = v;
}

static void update_queued_positions(Intersection *inter) {
    for (int l = 0; l < NUM_LANES; l++) {
        QueueNode *curr = inter->lanes[l].head;
        int idx = 0;
        while (curr != NULL) {
            float target_offset = STOP_LINE_DIST + 9.0f + (float)idx * 15.0f;
            if (target_offset > SPAWN_DIST) target_offset = SPAWN_DIST;
            switch ((LaneDir)l) {
                case LANE_NORTH: curr->data.x = -8.0f; curr->data.y = -target_offset; break;
                case LANE_SOUTH: curr->data.x =  8.0f; curr->data.y =  target_offset; break;
                case LANE_WEST:  curr->data.x = -target_offset; curr->data.y =  8.0f; break;
                case LANE_EAST:  curr->data.x =  target_offset; curr->data.y = -8.0f; break;
                default: break;
            }
            curr = curr->next;
            idx++;
        }
    }
}

static void step_emergency_vehicles(Simulation *sim, Intersection *inter) {
    /* Update positions and ETAs of all emergency vehicles in the PQ */
    for (size_t i = 0; i < inter->emergency_pq.size; i++) {
        Vehicle *ev = &inter->emergency_pq.items[i].vehicle;
        LightState light = intersection_get_lane_light(inter, ev->lane);
        bool can_cross = (light == LIGHT_GREEN);

        /* Move toward stop line */
        float dist_to_stop = 0.0f;
        switch (ev->lane) {
            case LANE_NORTH:
                ev->y += ev->speed;
                dist_to_stop = -STOP_LINE_DIST - ev->y;
                break;
            case LANE_SOUTH:
                ev->y -= ev->speed;
                dist_to_stop = ev->y - STOP_LINE_DIST;
                break;
            case LANE_WEST:
                ev->x += ev->speed;
                dist_to_stop = -STOP_LINE_DIST - ev->x;
                break;
            case LANE_EAST:
                ev->x -= ev->speed;
                dist_to_stop = ev->x - STOP_LINE_DIST;
                break;
            default: break;
        }

        if (dist_to_stop < 0.0f) {
            if (!can_cross && sim->config.mode == SIM_MODE_FIXED) {
                /* Wait just behind stop line in fixed mode if red */
                switch (ev->lane) {
                    case LANE_NORTH: ev->y = -STOP_LINE_DIST - 4.0f; break;
                    case LANE_SOUTH: ev->y =  STOP_LINE_DIST + 4.0f; break;
                    case LANE_WEST:  ev->x = -STOP_LINE_DIST - 4.0f; break;
                    case LANE_EAST:  ev->x =  STOP_LINE_DIST + 4.0f; break;
                    default: break;
                }
                dist_to_stop = 4.0f;
            } else if (!can_cross) {
                /* Hold at stop line until all-red clears */
                switch (ev->lane) {
                    case LANE_NORTH: ev->y = -STOP_LINE_DIST - 2.0f; break;
                    case LANE_SOUTH: ev->y =  STOP_LINE_DIST + 2.0f; break;
                    case LANE_WEST:  ev->x = -STOP_LINE_DIST - 2.0f; break;
                    case LANE_EAST:  ev->x =  STOP_LINE_DIST + 2.0f; break;
                    default: break;
                }
                dist_to_stop = 2.0f;
            }
        }
        ev->eta_ticks = (dist_to_stop > 0.0f) ? (dist_to_stop / ev->speed) : 0.0f;
    }

    /* Re-heapify via aging check (also handles ETA updates) */
    pq_apply_aging(&inter->emergency_pq, sim->tick, 50, 1);

    /* Check if highest-priority emergency vehicle has crossed the stop line on green */
    Vehicle top;
    while (pq_peek(&inter->emergency_pq, &top)) {
        LightState light = intersection_get_lane_light(inter, top.lane);
        bool past_stop = false;
        switch (top.lane) {
            case LANE_NORTH: past_stop = (top.y >= -STOP_LINE_DIST); break;
            case LANE_SOUTH: past_stop = (top.y <=  STOP_LINE_DIST); break;
            case LANE_WEST:  past_stop = (top.x >= -STOP_LINE_DIST); break;
            case LANE_EAST:  past_stop = (top.x <=  STOP_LINE_DIST); break;
            default: break;
        }
        if (past_stop && light == LIGHT_GREEN) {
            Vehicle popped;
            pq_pop(&inter->emergency_pq, &popped);
            popped.enter_tick = sim->tick;
            sim->metrics.emergency_cleared++;
            sim->metrics.emergency_response_ticks += (sim->tick - popped.arrival_tick);
            sim->metrics.total_cleared++;
            add_crossing_vehicle(inter, popped);

            char msg[128];
            snprintf(msg, sizeof(msg), "%s #%lu cleared stop line at J%d",
                     vehicle_type_str(popped.type), (unsigned long)popped.id, inter->id + 1);
            log_event(sim, "preempt", inter->id, msg);

            if (inter->preempt_active && inter->preempt_emergency_id == popped.id) {
                inter->preempt_active = false;
                inter->recovery_remaining = RECOVERY_TICKS;
            }
        } else {
            break;
        }
    }
}

static void step_signal_controller(Simulation *sim, Intersection *inter) {
    /* 1. Handle all-red clearance countdown */
    if (inter->all_red_remaining > 0) {
        inter->all_red_remaining--;
        return;
    }

    /* 2. Check starvation / aging on regular red lanes (Smart mode) */
    if (sim->config.mode == SIM_MODE_SMART) {
        for (int l = 0; l < NUM_LANES; l++) {
            if (intersection_get_lane_light(inter, (LaneDir)l) == LIGHT_RED) {
                Vehicle front;
                if (queue_peek(&inter->lanes[l], &front)) {
                    uint32_t wait = sim->tick - front.arrival_tick;
                    if (wait >= STARVATION_AGE_TICKS &&
                        (sim->tick - inter->last_starvation_log_tick[l]) >= STARVATION_AGE_TICKS) {
                        inter->lane_age_boost[l]++;
                        inter->last_starvation_log_tick[l] = sim->tick;
                        sim->metrics.starvation_events++;
                        char msg[128];
                        snprintf(msg, sizeof(msg), "Aging boost on J%d lane %s (wait %lus)",
                                 inter->id + 1, lane_dir_str((LaneDir)l),
                                 (unsigned long)(wait / TICKS_PER_SEC));
                        log_event(sim, "starvation", inter->id, msg);
                    }
                }
            } else {
                inter->lane_age_boost[l] = 0;
            }
        }
    }

    /* 3. Smart-mode Emergency Preemption */
    if (sim->config.mode == SIM_MODE_SMART) {
        Vehicle top;
        if (pq_peek(&inter->emergency_pq, &top) && top.eta_ticks <= DETECTION_RANGE_TICKS) {
            bool target_is_green = phase_matches_lane(inter->current_phase, top.lane);

            if (!inter->preempt_active) {
                inter->preempt_active = true;
                inter->preempt_lane = top.lane;
                inter->preempt_emergency_id = top.id;
                inter->preempt_elapsed_ticks = 0;
                inter->resume_phase = inter->current_phase;
                sim->metrics.preemption_count++;

                char msg[128];
                snprintf(msg, sizeof(msg), "%s #%lu detected at J%d lane %s, preempting!",
                         vehicle_type_str(top.type), (unsigned long)top.id,
                         inter->id + 1, lane_dir_str(top.lane));
                log_event(sim, "preempt", inter->id, msg);

                /* Multi-intersection corridor pre-alert */
                if (top.target_intersection >= 0 && top.target_intersection < sim->config.num_intersections) {
                    char cmsg[128];
                    snprintf(cmsg, sizeof(cmsg), "Green corridor: pre-clearing J%d for %s #%lu",
                             top.target_intersection + 1, vehicle_type_str(top.type), (unsigned long)top.id);
                    log_event(sim, "corridor", top.target_intersection, cmsg);
                }
            }

            inter->preempt_elapsed_ticks++;

            /* Max preemption safeguard */
            if (inter->preempt_elapsed_ticks >= MAX_PREEMPT_TICKS) {
                inter->preempt_active = false;
                inter->recovery_remaining = RECOVERY_TICKS;
                advance_phase_ring(sim, inter, "max preempt safeguard");
                return;
            }

            if (target_is_green) {
                /* Hold green until emergency vehicle clears */
                return;
            } else if (!phase_is_yellow(inter->current_phase)) {
                /* Safely transition conflicting green -> yellow (respecting min green or at least 10 ticks) */
                if (inter->phase_elapsed_ticks >= 10) {
                    advance_phase_ring(sim, inter, "emergency preempt");
                    return;
                }
            }
        } else if (inter->preempt_active) {
            inter->preempt_active = false;
        }
    }

    if (inter->recovery_remaining > 0) {
        inter->recovery_remaining--;
    }

    /* 4. Normal phase timing via Circular Queue */
    inter->phase_elapsed_ticks++;
    if (inter->phase_elapsed_ticks >= inter->phase_target_ticks) {
        advance_phase_ring(sim, inter, "timer");
    }
}

static void step_regular_queues(Simulation *sim, Intersection *inter) {
    /* Dequeue 1 vehicle per green lane every 4 ticks (saturation flow rate) */
    if (sim->tick % 4 == 0) {
        for (int l = 0; l < NUM_LANES; l++) {
            if (sim->blocked_intersection == inter->id && sim->blocked_lane == l) {
                continue;
            }
            if (intersection_get_lane_light(inter, (LaneDir)l) == LIGHT_GREEN) {
                Vehicle v;
                if (queue_dequeue(&inter->lanes[l], &v)) {
                    v.enter_tick = sim->tick;
                    sim->metrics.total_cleared++;
                    sim->metrics.total_wait_ticks += (sim->tick - v.arrival_tick);
                    add_crossing_vehicle(inter, v);
                    snprintf(inter->last_queue_op, sizeof(inter->last_queue_op), "dequeue");
                    inter->last_queue_lane = l;
                }
            }
        }
    }
    update_queued_positions(inter);
}

static void step_crossing_vehicles(Simulation *sim, Intersection *inter) {
    int write_idx = 0;
    for (int i = 0; i < inter->crossing_count; i++) {
        Vehicle v = inter->crossing[i];
        switch (v.lane) {
            case LANE_NORTH: v.y += v.speed; break;
            case LANE_SOUTH: v.y -= v.speed; break;
            case LANE_WEST:  v.x += v.speed; break;
            case LANE_EAST:  v.x -= v.speed; break;
            default: break;
        }
        bool exited = (v.x > EXIT_DIST || v.x < -EXIT_DIST || v.y > EXIT_DIST || v.y < -EXIT_DIST);
        if (exited) {
            /* Multi-intersection corridor transfer for emergency vehicles */
            if (vehicle_is_emergency(v.type) &&
                v.target_intersection >= 0 &&
                v.target_intersection < sim->config.num_intersections &&
                v.target_intersection != inter->id) {
                v.intersection_id = v.target_intersection;
                v.target_intersection = (v.target_intersection + 1 < sim->config.num_intersections)
                                        ? v.target_intersection + 1 : -1;
                v.arrival_tick = sim->tick;
                intersection_push_emergency(&sim->intersections[v.intersection_id], v);
            }
        } else {
            inter->crossing[write_idx++] = v;
        }
    }
    inter->crossing_count = write_idx;
}

bool sim_init(Simulation *sim, SimConfig cfg) {
    if (!sim) return false;
    memset(sim, 0, sizeof(*sim));

    if (cfg.num_intersections < 1) cfg.num_intersections = 1;
    if (cfg.num_intersections > MAX_INTERSECTIONS) cfg.num_intersections = MAX_INTERSECTIONS;
    if (cfg.arrival_rate <= 0.0f) cfg.arrival_rate = 1.5f;
    if (cfg.speed <= 0.0f) cfg.speed = 1.0f;
    if (cfg.seed == 0) cfg.seed = 42u;
    sim->config = cfg;

    for (int i = 0; i < MAX_INTERSECTIONS; i++) {
        if (!intersection_init(&sim->intersections[i], i)) {
            sim_destroy(sim);
            return false;
        }
    }
    if (!cq_init(&sim->event_log, EVENT_LOG_CAPACITY, sizeof(SimEvent))) {
        sim_destroy(sim);
        return false;
    }
    if (!cq_init(&sim->metrics_window, METRICS_WINDOW_CAPACITY, sizeof(TickMetric))) {
        sim_destroy(sim);
        return false;
    }

    sim_reset(sim);
    return true;
}

void sim_destroy(Simulation *sim) {
    if (!sim) return;
    for (int i = 0; i < MAX_INTERSECTIONS; i++) {
        intersection_destroy(&sim->intersections[i]);
    }
    cq_destroy(&sim->event_log);
    cq_destroy(&sim->metrics_window);
}

void sim_reset(Simulation *sim) {
    if (!sim) return;
    for (int i = 0; i < MAX_INTERSECTIONS; i++) {
        intersection_reset(&sim->intersections[i]);
    }
    cq_clear(&sim->event_log);
    cq_clear(&sim->metrics_window);
    memset(&sim->metrics, 0, sizeof(sim->metrics));

    sim->tick = 0;
    sim->next_vehicle_id = 1;
    sim->rng_state = sim->config.seed;
    sim->blocked_intersection = -1;
    sim->blocked_lane = -1;

    log_event(sim, "signal", 0, "Simulation initialized");
}

bool sim_spawn_vehicle(Simulation *sim, int intersection_id, LaneDir lane, VehicleType type) {
    if (!sim) return false;
    if (intersection_id < 0 || intersection_id >= sim->config.num_intersections) return false;
    if (lane < 0 || lane >= NUM_LANES) return false;

    Vehicle v;
    memset(&v, 0, sizeof(v));
    v.id = sim->next_vehicle_id++;
    v.type = type;
    v.intersection_id = intersection_id;
    v.lane = lane;
    v.priority = vehicle_base_priority(type);
    v.arrival_tick = sim->tick;
    v.last_aged_tick = sim->tick;
    v.target_intersection = -1;

    if (vehicle_is_emergency(type) && lane == LANE_WEST &&
        intersection_id + 1 < sim->config.num_intersections) {
        v.target_intersection = intersection_id + 1;
    }

    sim->metrics.total_spawned++;
    Intersection *inter = &sim->intersections[intersection_id];

    if (vehicle_is_emergency(type)) {
        char msg[128];
        snprintf(msg, sizeof(msg), "Spawned %s #%lu at J%d lane %s",
                 vehicle_type_str(type), (unsigned long)v.id,
                 intersection_id + 1, lane_dir_str(lane));
        log_event(sim, "spawn", intersection_id, msg);
        return intersection_push_emergency(inter, v);
    } else {
        return intersection_enqueue_regular(inter, v);
    }
}

void sim_step(Simulation *sim) {
    if (!sim) return;
    sim->tick++;

    /* Stochastic vehicle arrival based on arrival_rate (per second) */
    float prob_per_tick = sim->config.arrival_rate / (float)TICKS_PER_SEC;
    while (prob_per_tick > 0.0f) {
        float p = (prob_per_tick > 1.0f) ? 1.0f : prob_per_tick;
        if (rng_float(sim) < p) {
            int j = (int)(rng_next(sim) % (uint32_t)sim->config.num_intersections);
            LaneDir lane = (LaneDir)(rng_next(sim) % NUM_LANES);
            /* ~3% chance of automatic emergency vehicle */
            float er = rng_float(sim);
            VehicleType vtype = VEH_REGULAR;
            if (er < 0.015f) vtype = VEH_AMBULANCE;
            else if (er < 0.024f) vtype = VEH_FIRE_TRUCK;
            else if (er < 0.030f) vtype = VEH_POLICE;
            sim_spawn_vehicle(sim, j, lane, vtype);
        }
        prob_per_tick -= 1.0f;
    }

    int current_max_q = 0;
    int active_emerg = 0;

    for (int i = 0; i < sim->config.num_intersections; i++) {
        Intersection *inter = &sim->intersections[i];
        step_emergency_vehicles(sim, inter);
        step_signal_controller(sim, inter);
        step_regular_queues(sim, inter);
        step_crossing_vehicles(sim, inter);

        for (int l = 0; l < NUM_LANES; l++) {
            int qlen = (int)queue_size(&inter->lanes[l]);
            if (qlen > current_max_q) current_max_q = qlen;
        }
        active_emerg += (int)pq_size(&inter->emergency_pq);
    }

    if ((uint32_t)current_max_q > sim->metrics.max_queue_length) {
        sim->metrics.max_queue_length = (uint32_t)current_max_q;
    }

    /* Update aggregate metrics */
    if (sim->metrics.total_cleared > 0) {
        sim->metrics.avg_wait_sec =
            ((float)sim->metrics.total_wait_ticks / (float)sim->metrics.total_cleared) / (float)TICKS_PER_SEC;
    }
    if (sim->metrics.emergency_cleared > 0) {
        sim->metrics.avg_emergency_response_sec =
            ((float)sim->metrics.emergency_response_ticks / (float)sim->metrics.emergency_cleared) / (float)TICKS_PER_SEC;
    }
    float elapsed_min = ((float)sim->tick / (float)TICKS_PER_SEC) / 60.0f;
    if (elapsed_min > 0.01f) {
        sim->metrics.throughput_per_min = (float)sim->metrics.total_cleared / elapsed_min;
    }

    /* Record rolling window metric every 5 ticks (1 second) */
    if (sim->tick % TICKS_PER_SEC == 0) {
        TickMetric tm;
        tm.tick = sim->tick;
        tm.avg_wait_sec = sim->metrics.avg_wait_sec;
        tm.throughput_per_min = sim->metrics.throughput_per_min;
        tm.max_queue_len = current_max_q;
        tm.avg_emergency_sec = sim->metrics.avg_emergency_response_sec;
        tm.active_emergencies = active_emerg;
        cq_enqueue_overwrite(&sim->metrics_window, &tm);
    }
}

bool sim_apply_scenario(Simulation *sim, const char *name) {
    if (!sim || !name) return false;
    sim_reset(sim);

    if (strcmp(name, "rush_hour") == 0) {
        sim->config.arrival_rate = 4.5f;
        for (int i = 0; i < sim->config.num_intersections; i++) {
            for (int l = 0; l < NUM_LANES; l++) {
                for (int k = 0; k < 5; k++) {
                    sim_spawn_vehicle(sim, i, (LaneDir)l, VEH_REGULAR);
                }
            }
        }
        log_event(sim, "scenario", 0, "Scenario: Rush Hour activated");
        return true;
    } else if (strcmp(name, "multi_ambulance") == 0) {
        sim->config.arrival_rate = 2.5f;
        sim_spawn_vehicle(sim, 0, LANE_WEST, VEH_AMBULANCE);
        sim_spawn_vehicle(sim, 0, LANE_NORTH, VEH_FIRE_TRUCK);
        if (sim->config.num_intersections > 1) {
            sim_spawn_vehicle(sim, 1, LANE_SOUTH, VEH_POLICE);
        }
        log_event(sim, "scenario", 0, "Scenario: Multi-Emergency Convoy activated");
        return true;
    } else if (strcmp(name, "accident") == 0) {
        sim->config.arrival_rate = 3.0f;
        sim->blocked_intersection = 0;
        sim->blocked_lane = LANE_EAST;
        for (int k = 0; k < 6; k++) {
            sim_spawn_vehicle(sim, 0, LANE_EAST, VEH_REGULAR);
        }
        sim_spawn_vehicle(sim, 0, LANE_NORTH, VEH_AMBULANCE);
        log_event(sim, "scenario", 0, "Scenario: Accident blocking J1 Eastbound");
        return true;
    } else if (strcmp(name, "night") == 0) {
        sim->config.arrival_rate = 0.5f;
        log_event(sim, "scenario", 0, "Scenario: Late Night low-traffic mode");
        return true;
    }
    return false;
}

void sim_compare(uint32_t seed, int num_intersections, float arrival_rate, uint32_t ticks,
                 SimMetrics *out_fixed, SimMetrics *out_smart) {
    SimConfig cfg_fixed = { arrival_rate, 1.0f, num_intersections, seed, SIM_MODE_FIXED };
    SimConfig cfg_smart = { arrival_rate, 1.0f, num_intersections, seed, SIM_MODE_SMART };

    Simulation s_fixed, s_smart;
    if (sim_init(&s_fixed, cfg_fixed)) {
        for (uint32_t t = 0; t < ticks; t++) sim_step(&s_fixed);
        if (out_fixed) *out_fixed = s_fixed.metrics;
        sim_destroy(&s_fixed);
    }
    if (sim_init(&s_smart, cfg_smart)) {
        for (uint32_t t = 0; t < ticks; t++) sim_step(&s_smart);
        if (out_smart) *out_smart = s_smart.metrics;
        sim_destroy(&s_smart);
    }
}
