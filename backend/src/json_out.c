#include "json_out.h"
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    char *buf;
    size_t len;
    size_t cap;
    bool oom;
} JsonBuf;

static void jb_init(JsonBuf *jb, size_t initial_cap) {
    jb->buf = (char *)malloc(initial_cap);
    jb->len = 0;
    jb->cap = jb->buf ? initial_cap : 0;
    jb->oom = (jb->buf == NULL);
    if (jb->buf) jb->buf[0] = '\0';
}

static void jb_ensure(JsonBuf *jb, size_t extra) {
    if (jb->oom) return;
    if (jb->len + extra + 1 <= jb->cap) return;
    size_t new_cap = jb->cap * 2;
    while (new_cap < jb->len + extra + 1) new_cap *= 2;
    char *nb = (char *)realloc(jb->buf, new_cap);
    if (!nb) {
        free(jb->buf);
        jb->buf = NULL;
        jb->oom = true;
        return;
    }
    jb->buf = nb;
    jb->cap = new_cap;
}

static void jb_appendf(JsonBuf *jb, const char *fmt, ...) {
    if (jb->oom) return;
    va_list args;
    va_start(args, fmt);
    int needed = vsnprintf(NULL, 0, fmt, args);
    va_end(args);
    if (needed < 0) return;

    jb_ensure(jb, (size_t)needed);
    if (jb->oom) return;

    va_start(args, fmt);
    vsnprintf(jb->buf + jb->len, jb->cap - jb->len, fmt, args);
    va_end(args);
    jb->len += (size_t)needed;
}

static void jb_append_escaped_str(JsonBuf *jb, const char *s) {
    jb_appendf(jb, "\"");
    if (s) {
        for (const char *p = s; *p; p++) {
            unsigned char c = (unsigned char)*p;
            if (c == '"' || c == '\\') {
                jb_appendf(jb, "\\%c", c);
            } else if (c == '\n') {
                jb_appendf(jb, "\\n");
            } else if (c == '\r') {
                jb_appendf(jb, "\\r");
            } else if (c == '\t') {
                jb_appendf(jb, "\\t");
            } else if (c >= 32) {
                jb_appendf(jb, "%c", c);
            }
        }
    }
    jb_appendf(jb, "\"");
}

static void append_metrics_obj(JsonBuf *jb, const SimMetrics *m) {
    jb_appendf(jb,
        "{\"totalSpawned\":%lu,\"totalCleared\":%lu,\"avgWaitSec\":%.3f,"
        "\"maxQueueLength\":%lu,\"emergencyCleared\":%lu,"
        "\"avgEmergencyResponseSec\":%.3f,\"preemptionCount\":%lu,"
        "\"starvationEvents\":%lu,\"spillbackEvents\":%lu,\"disruptedVehicles\":%lu,"
        "\"throughputPerMin\":%.2f}",
        (unsigned long)m->total_spawned,
        (unsigned long)m->total_cleared,
        m->avg_wait_sec,
        (unsigned long)m->max_queue_length,
        (unsigned long)m->emergency_cleared,
        m->avg_emergency_response_sec,
        (unsigned long)m->preemption_count,
        (unsigned long)m->starvation_events,
        (unsigned long)m->spillback_events,
        (unsigned long)m->disrupted_vehicles,
        m->throughput_per_min);
}

static void append_vehicle_obj(JsonBuf *jb, const Vehicle *v) {
    jb_appendf(jb,
        "{\"id\":%lu,\"type\":\"%s\",\"lane\":\"%s\",\"x\":%.2f,\"y\":%.2f,"
        "\"arrivalTick\":%lu,\"priority\":%d,\"etaTicks\":%.2f}",
        (unsigned long)v->id,
        vehicle_type_str(v->type),
        lane_dir_str(v->lane),
        v->x, v->y,
        (unsigned long)v->arrival_tick,
        v->priority,
        v->eta_ticks);
}

char *json_serialize_state(const Simulation *sim) {
    if (!sim) return NULL;
    JsonBuf jb;
    jb_init(&jb, 8192);

    jb_appendf(&jb, "{");
    jb_appendf(&jb, "\"tick\":%lu,\"running\":%s,",
               (unsigned long)sim->tick, sim->running ? "true" : "false");

    jb_appendf(&jb,
        "\"config\":{\"arrivalRate\":%.2f,\"speed\":%.2f,\"numIntersections\":%d,\"seed\":%lu,\"mode\":\"%s\"},",
        sim->config.arrival_rate,
        sim->config.speed,
        sim->config.num_intersections,
        (unsigned long)sim->config.seed,
        sim->config.mode == SIM_MODE_SMART ? "smart" : "fixed");

    jb_appendf(&jb, "\"blocked\":{\"intersection\":%d,\"lane\":%d},",
               sim->blocked_intersection, sim->blocked_lane);

    jb_appendf(&jb, "\"metrics\":");
    append_metrics_obj(&jb, &sim->metrics);

    /* Rolling metrics history from CircularQueue */
    jb_appendf(&jb, ",\"metricsHistory\":[");
    size_t mh_count = cq_size(&sim->metrics_window);
    for (size_t i = 0; i < mh_count; i++) {
        TickMetric tm;
        if (cq_get_at(&sim->metrics_window, i, &tm)) {
            if (i > 0) jb_appendf(&jb, ",");
            jb_appendf(&jb,
                "{\"tick\":%lu,\"avgWaitSec\":%.3f,\"throughputPerMin\":%.2f,"
                "\"maxQueueLen\":%d,\"avgEmergencySec\":%.3f,\"activeEmergencies\":%d}",
                (unsigned long)tm.tick, tm.avg_wait_sec, tm.throughput_per_min,
                tm.max_queue_len, tm.avg_emergency_sec, tm.active_emergencies);
        }
    }
    jb_appendf(&jb, "]");

    /* Intersections */
    jb_appendf(&jb, ",\"intersections\":[");
    for (int i = 0; i < sim->config.num_intersections; i++) {
        const Intersection *inter = &sim->intersections[i];
        if (i > 0) jb_appendf(&jb, ",");
        jb_appendf(&jb, "{");
        jb_appendf(&jb,
            "\"id\":%d,\"currentPhase\":\"%s\",\"phaseElapsedTicks\":%lu,"
            "\"phaseTargetTicks\":%lu,\"allRedRemaining\":%lu,"
            "\"preemptActive\":%s,\"preemptLane\":\"%s\",\"preemptEmergencyId\":%lu,"
            "\"recoveryRemaining\":%lu,\"laneCapacity\":%d,"
            "\"laneFull\":{\"N\":%s,\"E\":%s,\"S\":%s,\"W\":%s},"
            "\"lastQueueOp\":\"%s\",\"lastQueueLane\":%d,\"decision\":",
            inter->id,
            phase_str(inter->current_phase),
            (unsigned long)inter->phase_elapsed_ticks,
            (unsigned long)inter->phase_target_ticks,
            (unsigned long)inter->all_red_remaining,
            inter->preempt_active ? "true" : "false",
            lane_dir_str(inter->preempt_lane),
            (unsigned long)inter->preempt_emergency_id,
            (unsigned long)inter->recovery_remaining,
            MAX_LANE_CAPACITY,
            inter->lane_full[LANE_NORTH] ? "true" : "false",
            inter->lane_full[LANE_EAST] ? "true" : "false",
            inter->lane_full[LANE_SOUTH] ? "true" : "false",
            inter->lane_full[LANE_WEST] ? "true" : "false",
            inter->last_queue_op,
            inter->last_queue_lane);
        jb_append_escaped_str(&jb, inter->last_decision);
        jb_appendf(&jb, ",");

        /* Lights */
        jb_appendf(&jb, "\"lights\":{\"N\":\"%s\",\"E\":\"%s\",\"S\":\"%s\",\"W\":\"%s\"},",
                   light_state_str(intersection_get_lane_light(inter, LANE_NORTH)),
                   light_state_str(intersection_get_lane_light(inter, LANE_EAST)),
                   light_state_str(intersection_get_lane_light(inter, LANE_SOUTH)),
                   light_state_str(intersection_get_lane_light(inter, LANE_WEST)));

        /* Lane FIFO Queues */
        jb_appendf(&jb, "\"lanes\":{");
        for (int l = 0; l < NUM_LANES; l++) {
            if (l > 0) jb_appendf(&jb, ",");
            jb_appendf(&jb, "\"%s\":[", lane_dir_str((LaneDir)l));
            const QueueNode *curr = inter->lanes[l].head;
            int idx = 0;
            while (curr != NULL && idx < 40) {
                if (idx > 0) jb_appendf(&jb, ",");
                append_vehicle_obj(&jb, &curr->data);
                curr = curr->next;
                idx++;
            }
            jb_appendf(&jb, "]");
        }
        jb_appendf(&jb, "},");

        /* Crossing vehicles */
        jb_appendf(&jb, "\"crossing\":[");
        for (int c = 0; c < inter->crossing_count; c++) {
            if (c > 0) jb_appendf(&jb, ",");
            append_vehicle_obj(&jb, &inter->crossing[c]);
        }
        jb_appendf(&jb, "],");

        /* Phase Ring Circular Queue */
        jb_appendf(&jb, "\"phaseRing\":{\"head\":%lu,\"tail\":%lu,\"count\":%lu,\"capacity\":%lu,\"items\":[",
                   (unsigned long)inter->phase_ring.head,
                   (unsigned long)inter->phase_ring.tail,
                   (unsigned long)inter->phase_ring.count,
                   (unsigned long)inter->phase_ring.capacity);
        for (size_t p = 0; p < inter->phase_ring.capacity; p++) {
            SignalPhase sp = PHASE_NS_GREEN;
            memcpy(&sp, inter->phase_ring.buffer + p * inter->phase_ring.elem_size, sizeof(SignalPhase));
            if (p > 0) jb_appendf(&jb, ",");
            jb_appendf(&jb, "\"%s\"", phase_str(sp));
        }
        jb_appendf(&jb, "]},");

        /* Emergency Priority Queue (Binary Min-Heap array) */
        jb_appendf(&jb,
                   "\"emergencyPQ\":{\"lastOp\":\"%s\",\"lastAffectedIdx\":%d,"
                   "\"swaps\":%lu,\"comparisons\":%lu,\"size\":%lu,\"items\":[",
                   inter->emergency_pq.last_op,
                   inter->emergency_pq.last_affected_idx,
                   (unsigned long)inter->emergency_pq.last_swaps,
                   (unsigned long)inter->emergency_pq.last_comparisons,
                   (unsigned long)inter->emergency_pq.size);
        for (size_t h = 0; h < inter->emergency_pq.size; h++) {
            const PQItem *it = &inter->emergency_pq.items[h];
            if (h > 0) jb_appendf(&jb, ",");
            jb_appendf(&jb,
                "{\"id\":%lu,\"type\":\"%s\",\"lane\":\"%s\",\"priority\":%d,"
                "\"effectivePriority\":%d,\"etaTicks\":%.2f,\"arrivalTick\":%lu,"
                "\"x\":%.2f,\"y\":%.2f}",
                (unsigned long)it->vehicle.id,
                vehicle_type_str(it->vehicle.type),
                lane_dir_str(it->vehicle.lane),
                it->vehicle.priority,
                it->effective_priority,
                it->vehicle.eta_ticks,
                (unsigned long)it->vehicle.arrival_tick,
                it->vehicle.x, it->vehicle.y);
        }
        jb_appendf(&jb, "]}");

        jb_appendf(&jb, "}");
    }
    jb_appendf(&jb, "]}");

    return jb.oom ? NULL : jb.buf;
}

char *json_serialize_metrics(const Simulation *sim) {
    if (!sim) return NULL;
    JsonBuf jb;
    jb_init(&jb, 512);
    append_metrics_obj(&jb, &sim->metrics);
    return jb.oom ? NULL : jb.buf;
}

char *json_serialize_events(const Simulation *sim) {
    if (!sim) return NULL;
    JsonBuf jb;
    jb_init(&jb, 4096);
    jb_appendf(&jb, "{\"head\":%lu,\"tail\":%lu,\"count\":%lu,\"capacity\":%lu,\"events\":[",
               (unsigned long)sim->event_log.head,
               (unsigned long)sim->event_log.tail,
               (unsigned long)sim->event_log.count,
               (unsigned long)sim->event_log.capacity);
    size_t count = cq_size(&sim->event_log);
    for (size_t i = 0; i < count; i++) {
        SimEvent ev;
        if (cq_get_at(&sim->event_log, i, &ev)) {
            if (i > 0) jb_appendf(&jb, ",");
            jb_appendf(&jb, "{\"tick\":%lu,\"category\":\"%s\",\"intersection\":%d,\"message\":",
                       (unsigned long)ev.tick, ev.category, ev.intersection_id);
            jb_append_escaped_str(&jb, ev.message);
            jb_appendf(&jb, "}");
        }
    }
    jb_appendf(&jb, "]}");
    return jb.oom ? NULL : jb.buf;
}

char *json_serialize_compare(const SimMetrics *fixed_m, const SimMetrics *smart_m, uint32_t seed) {
    if (!fixed_m || !smart_m) return NULL;
    JsonBuf jb;
    jb_init(&jb, 1024);
    jb_appendf(&jb, "{\"seed\":%lu,\"fixed\":", (unsigned long)seed);
    append_metrics_obj(&jb, fixed_m);
    jb_appendf(&jb, ",\"smart\":");
    append_metrics_obj(&jb, smart_m);
    jb_appendf(&jb, "}");
    return jb.oom ? NULL : jb.buf;
}

static float calc_pct_change(float base_val, float new_val) {
    if (base_val <= 0.0001f) return 0.0f;
    return ((new_val - base_val) / base_val) * 100.0f;
}

char *json_serialize_compare_multi(const SimMetrics *fixed_m, const SimMetrics *smart_m,
                                   const uint32_t *seeds, int num_seeds, uint32_t ticks,
                                   const SimMetrics *fixed_rates, const SimMetrics *smart_rates) {
    if (!fixed_m || !smart_m || !seeds || num_seeds <= 0) return NULL;
    JsonBuf jb;
    jb_init(&jb, 4096);
    jb_appendf(&jb, "{\"seed\":%lu,\"ticks\":%lu,\"seeds\":[",
               (unsigned long)seeds[0], (unsigned long)ticks);
    for (int i = 0; i < num_seeds; i++) {
        if (i > 0) jb_appendf(&jb, ",");
        jb_appendf(&jb, "%lu", (unsigned long)seeds[i]);
    }
    jb_appendf(&jb, "],\"fixed\":");
    append_metrics_obj(&jb, fixed_m);
    jb_appendf(&jb, ",\"smart\":");
    append_metrics_obj(&jb, smart_m);

    jb_appendf(&jb,
        ",\"pctChange\":{\"emergencyResponsePct\":%.2f,\"avgWaitPct\":%.2f,\"throughputPct\":%.2f}",
        calc_pct_change(fixed_m->avg_emergency_response_sec, smart_m->avg_emergency_response_sec),
        calc_pct_change(fixed_m->avg_wait_sec, smart_m->avg_wait_sec),
        calc_pct_change(fixed_m->throughput_per_min, smart_m->throughput_per_min));

    if (fixed_rates && smart_rates) {
        jb_appendf(&jb, ",\"byArrivalRate\":[");
        for (int r = 0; r < 4; r++) {
            if (r > 0) jb_appendf(&jb, ",");
            jb_appendf(&jb,
                "{\"rate\":%d,\"fixedEmerg\":%.3f,\"smartEmerg\":%.3f,"
                "\"fixedWait\":%.3f,\"smartWait\":%.3f,"
                "\"fixedThroughput\":%.2f,\"smartThroughput\":%.2f}",
                r + 1,
                fixed_rates[r].avg_emergency_response_sec,
                smart_rates[r].avg_emergency_response_sec,
                fixed_rates[r].avg_wait_sec,
                smart_rates[r].avg_wait_sec,
                fixed_rates[r].throughput_per_min,
                smart_rates[r].throughput_per_min);
        }
        jb_appendf(&jb, "]");
    }

    jb_appendf(&jb, "}");
    return jb.oom ? NULL : jb.buf;
}
