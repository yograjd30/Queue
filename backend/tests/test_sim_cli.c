#include <assert.h>
#include <stdio.h>
#include "../src/simulation.h"

int main(void) {
    printf("=== Phase 2: Simulation Engine CLI Verification ===\n");
    SimConfig cfg = { 2.5f, 1.0f, 2, 42u, SIM_MODE_SMART };
    Simulation sim;
    assert(sim_init(&sim, cfg));

    /* Spawn an ambulance at J1 Westbound (corridor to J2) and a police car at J1 Northbound */
    assert(sim_spawn_vehicle(&sim, 0, LANE_WEST, VEH_AMBULANCE));
    assert(sim_spawn_vehicle(&sim, 0, LANE_NORTH, VEH_POLICE));

    for (int t = 0; t < 200; t++) {
        sim_step(&sim);
    }

    printf("After 200 ticks (40s):\n");
    printf("  Spawned: %lu, Cleared: %lu, AvgWait: %.2fs\n",
           (unsigned long)sim.metrics.total_spawned,
           (unsigned long)sim.metrics.total_cleared,
           sim.metrics.avg_wait_sec);
    printf("  Emergency Cleared: %lu, AvgEmergResp: %.2fs, Preemptions: %lu\n",
           (unsigned long)sim.metrics.emergency_cleared,
           sim.metrics.avg_emergency_response_sec,
           (unsigned long)sim.metrics.preemption_count);
    printf("  MaxQueue: %lu, StarvationEvents: %lu, Throughput: %.1f/min\n",
           (unsigned long)sim.metrics.max_queue_length,
           (unsigned long)sim.metrics.starvation_events,
           sim.metrics.throughput_per_min);

    assert(sim.metrics.total_cleared > 0);
    assert(sim.metrics.emergency_cleared >= 2);
    assert(sim.metrics.preemption_count >= 1);

    /* Print last 5 events from circular buffer */
    size_t ev_count = cq_size(&sim.event_log);
    printf("  Event log count: %lu\n", (unsigned long)ev_count);
    size_t start = ev_count > 5 ? ev_count - 5 : 0;
    for (size_t i = start; i < ev_count; i++) {
        SimEvent ev;
        if (cq_get_at(&sim.event_log, i, &ev)) {
            printf("    [t=%lu][%s] %s\n", (unsigned long)ev.tick, ev.category, ev.message);
        }
    }

    sim_destroy(&sim);

    /* Compare Fixed vs Smart */
    SimMetrics m_fixed, m_smart;
    sim_compare(12345u, 2, 3.0f, 300, &m_fixed, &m_smart);
    printf("\nCompare (seed=12345, 300 ticks):\n");
    printf("  FIXED -> AvgWait: %.2fs, EmergResp: %.2fs, Cleared: %lu\n",
           m_fixed.avg_wait_sec, m_fixed.avg_emergency_response_sec, (unsigned long)m_fixed.total_cleared);
    printf("  SMART -> AvgWait: %.2fs, EmergResp: %.2fs, Cleared: %lu\n",
           m_smart.avg_wait_sec, m_smart.avg_emergency_response_sec, (unsigned long)m_smart.total_cleared);

    /* 3000-tick strict emergency priority & heap invariant stress test */
    printf("\nRunning 3000-tick heap invariant + strict priority stress test...\n");
    SimConfig stress_cfg = { 2.5f, 1.0f, 2, 777u, SIM_MODE_SMART };
    Simulation stress;
    assert(sim_init(&stress, stress_cfg));
    for (int t = 0; t < 3000; t++) {
        if (t % 90 == 0) {
            sim_spawn_vehicle(&stress, 0, LANE_WEST, VEH_POLICE);
            sim_spawn_vehicle(&stress, 0, LANE_NORTH, VEH_FIRE_TRUCK);
            sim_spawn_vehicle(&stress, 0, LANE_SOUTH, VEH_AMBULANCE);
        }
        sim_step(&stress);
        for (int j = 0; j < stress.config.num_intersections; j++) {
            const PriorityQueue *pq = &stress.intersections[j].emergency_pq;
            for (size_t i = 0; i < pq->size; i++) {
                /* Strict class priority: effective_priority must never drop below base priority */
                assert(pq->items[i].effective_priority >= vehicle_base_priority(pq->items[i].vehicle.type));
                if (i > 0) {
                    size_t p = (i - 1) / 2;
                    const PQItem *parent = &pq->items[p];
                    const PQItem *child = &pq->items[i];
                    if (child->effective_priority == parent->effective_priority) {
                        if (child->vehicle.eta_ticks == parent->vehicle.eta_ticks) {
                            if (child->vehicle.arrival_tick == parent->vehicle.arrival_tick) {
                                assert(parent->vehicle.id <= child->vehicle.id);
                            } else {
                                assert(parent->vehicle.arrival_tick <= child->vehicle.arrival_tick);
                            }
                        } else {
                            assert(parent->vehicle.eta_ticks <= child->vehicle.eta_ticks);
                        }
                    } else {
                        assert(parent->effective_priority <= child->effective_priority);
                    }
                }
            }
        }
    }
    printf("  3000-tick stress test PASSED (emergencies cleared: %lu, spillbacks: %lu, disrupted: %lu)\n",
           (unsigned long)stress.metrics.emergency_cleared,
           (unsigned long)stress.metrics.spillback_events,
           (unsigned long)stress.metrics.disrupted_vehicles);
    sim_destroy(&stress);

    printf("Phase 2 CLI verification PASSED!\n");
    return 0;
}
