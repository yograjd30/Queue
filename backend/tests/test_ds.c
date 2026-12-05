#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "../src/queue.h"
#include "../src/circular_queue.h"
#include "../src/priority_queue.h"

static Vehicle make_vehicle(uint32_t id, VehicleType type, uint32_t arrival, float eta) {
    Vehicle v;
    memset(&v, 0, sizeof(v));
    v.id = id;
    v.type = type;
    v.priority = vehicle_base_priority(type);
    v.arrival_tick = arrival;
    v.eta_ticks = eta;
    v.lane = LANE_NORTH;
    v.last_aged_tick = arrival;
    return v;
}

static void test_fifo_queue(void) {
    printf("Testing FIFO Queue...\n");
    Queue q;
    queue_init(&q);
    assert(queue_is_empty(&q));
    assert(queue_size(&q) == 0);

    Vehicle out;
    assert(!queue_dequeue(&q, &out));
    assert(!queue_peek(&q, &out));

    /* Enqueue 5 vehicles */
    for (uint32_t i = 1; i <= 5; i++) {
        assert(queue_enqueue(&q, make_vehicle(i, VEH_REGULAR, i * 10, 5.0f)));
    }
    assert(!queue_is_empty(&q));
    assert(queue_size(&q) == 5);

    assert(queue_peek(&q, &out) && out.id == 1);

    /* queue_to_array */
    Vehicle arr[3];
    size_t copied = queue_to_array(&q, arr, 3);
    assert(copied == 3);
    assert(arr[0].id == 1 && arr[1].id == 2 && arr[2].id == 3);

    /* Dequeue all and verify FIFO order */
    for (uint32_t i = 1; i <= 5; i++) {
        assert(queue_dequeue(&q, &out));
        assert(out.id == i);
    }
    assert(queue_is_empty(&q));
    assert(queue_size(&q) == 0);
    assert(!queue_dequeue(&q, &out));

    /* Re-enqueue after empty */
    assert(queue_enqueue(&q, make_vehicle(99, VEH_REGULAR, 100, 1.0f)));
    assert(queue_size(&q) == 1);
    assert(queue_peek(&q, &out) && out.id == 99);

    queue_destroy(&q);
    assert(queue_is_empty(&q));
    printf("  FIFO Queue passed!\n");
}

static void test_circular_queue(void) {
    printf("Testing Circular Queue...\n");
    CircularQueue cq;
    assert(cq_init(&cq, 4, sizeof(int)));
    assert(cq_is_empty(&cq));
    assert(!cq_is_full(&cq));
    assert(cq_capacity(&cq) == 4);

    int val = 0;
    assert(!cq_dequeue(&cq, &val));
    assert(!cq_peek(&cq, &val));

    /* Fill to capacity */
    for (int i = 10; i <= 40; i += 10) {
        assert(cq_enqueue(&cq, &i));
    }
    assert(cq_is_full(&cq));
    assert(cq_size(&cq) == 4);

    /* Enqueue when full must fail */
    int extra = 50;
    assert(!cq_enqueue(&cq, &extra));

    /* Dequeue 2 and wrap around */
    assert(cq_dequeue(&cq, &val) && val == 10);
    assert(cq_dequeue(&cq, &val) && val == 20);
    assert(cq_size(&cq) == 2);

    int v50 = 50, v60 = 60;
    assert(cq_enqueue(&cq, &v50));
    assert(cq_enqueue(&cq, &v60));
    assert(cq_is_full(&cq));

    /* Check logical order via cq_get_at */
    int expected[] = {30, 40, 50, 60};
    for (size_t i = 0; i < 4; i++) {
        assert(cq_get_at(&cq, i, &val) && val == expected[i]);
    }
    assert(!cq_get_at(&cq, 4, &val));

    /* Test rotate */
    int front = 0;
    assert(cq_rotate(&cq, &front) && front == 30);
    assert(cq_peek(&cq, &val) && val == 40);
    assert(cq_get_at(&cq, 3, &val) && val == 30);

    /* Test overwrite ring buffer */
    int v70 = 70;
    assert(cq_enqueue_overwrite(&cq, &v70));
    assert(cq_size(&cq) == 4);
    assert(cq_peek(&cq, &val) && val == 50);
    assert(cq_get_at(&cq, 3, &val) && val == 70);

    cq_clear(&cq);
    assert(cq_is_empty(&cq));
    cq_destroy(&cq);
    printf("  Circular Queue passed!\n");
}

static void test_priority_queue(void) {
    printf("Testing Priority Queue (Min-Heap)...\n");
    PriorityQueue pq;
    assert(pq_init(&pq, 2)); /* small initial capacity to test resize */
    assert(pq_is_empty(&pq));

    Vehicle out;
    assert(!pq_pop(&pq, &out));
    assert(!pq_peek(&pq, &out));

    /* Push Police (2), Fire Truck (1), Ambulance (0) */
    assert(pq_push(&pq, make_vehicle(1, VEH_POLICE, 5, 10.0f)));
    assert(pq_push(&pq, make_vehicle(2, VEH_FIRE_TRUCK, 8, 10.0f)));
    assert(pq_push(&pq, make_vehicle(3, VEH_AMBULANCE, 12, 10.0f)));

    /* Tie-break test: another Ambulance with smaller ETA (4.0 < 10.0) */
    assert(pq_push(&pq, make_vehicle(4, VEH_AMBULANCE, 15, 4.0f)));
    /* Tie-break test: another Police with earlier arrival (2 < 5) */
    assert(pq_push(&pq, make_vehicle(5, VEH_POLICE, 2, 10.0f)));

    assert(pq_size(&pq) == 5);

    /* Expected pop order:
       1) id=4 (Ambulance, eta=4.0)
       2) id=3 (Ambulance, eta=10.0)
       3) id=2 (Fire Truck, eta=10.0)
       4) id=5 (Police, eta=10.0, arrival=2)
       5) id=1 (Police, eta=10.0, arrival=5)
    */
    uint32_t expected_ids[] = {4, 3, 2, 5, 1};
    for (int i = 0; i < 5; i++) {
        assert(pq_pop(&pq, &out));
        assert(out.id == expected_ids[i]);
    }
    assert(pq_is_empty(&pq));

    /* Test aging: Police (prio 2) waiting since tick 0, Ambulance (prio 0) arriving at tick 100 */
    assert(pq_push(&pq, make_vehicle(10, VEH_POLICE, 0, 5.0f)));
    assert(pq_push(&pq, make_vehicle(11, VEH_AMBULANCE, 100, 8.0f)));

    /* Apply aging at tick 100 with threshold 40, boost 2 -> Police becomes priority 0 with eta 5.0 < 8.0 */
    int boosted = pq_apply_aging(&pq, 100, 40, 2);
    assert(boosted == 1);
    assert(pq_peek(&pq, &out) && out.id == 10);

    /* Test remove_by_id and update_eta */
    assert(pq_update_eta(&pq, 11, 2.0f));
    assert(pq_peek(&pq, &out) && out.id == 11);
    assert(pq_remove_by_id(&pq, 11, &out) && out.id == 11);
    assert(pq_size(&pq) == 1);
    assert(pq_peek(&pq, &out) && out.id == 10);

    /* Test pq_heapify after mutating ETAs directly */
    pq_clear(&pq);
    assert(pq_push(&pq, make_vehicle(20, VEH_AMBULANCE, 1, 20.0f)));
    assert(pq_push(&pq, make_vehicle(21, VEH_AMBULANCE, 2, 10.0f)));
    assert(pq_push(&pq, make_vehicle(22, VEH_AMBULANCE, 3, 5.0f)));
    assert(pq_push(&pq, make_vehicle(23, VEH_FIRE_TRUCK, 4, 2.0f)));

    /* Mutate ETAs out of order so id=20 becomes smallest ETA among ambulances */
    for (size_t i = 0; i < pq.size; i++) {
        if (pq.items[i].vehicle.id == 20) pq.items[i].vehicle.eta_ticks = 1.0f;
        if (pq.items[i].vehicle.id == 22) pq.items[i].vehicle.eta_ticks = 30.0f;
    }
    pq_heapify(&pq);
    assert(strcmp(pq.last_op, "reorder") == 0);
    assert(pq_pop(&pq, &out) && out.id == 20);
    assert(pq_pop(&pq, &out) && out.id == 21);
    assert(pq_pop(&pq, &out) && out.id == 22);
    assert(pq_pop(&pq, &out) && out.id == 23);

    pq_destroy(&pq);
    printf("  Priority Queue passed!\n");
}

int main(void) {
    test_fifo_queue();
    test_circular_queue();
    test_priority_queue();
    printf("All Phase 1 data structure tests PASSED!\n");
    return 0;
}
