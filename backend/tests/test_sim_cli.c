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

    printf("Phase 2 CLI verification PASSED!\n");
    return 0;
}
