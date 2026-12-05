#ifndef PRIORITY_QUEUE_H
#define PRIORITY_QUEUE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "vehicle.h"

/*
 * Binary Min-Heap Priority Queue implemented from scratch.
 * Used for:
 *   - Per-intersection emergency approach queue:
 *     Priority order: Ambulance (0) < Fire Truck (1) < Police (2).
 *     Ties broken by ETA to stop line, then arrival_tick, then vehicle id.
 *   - Supports aging so waiting entries never starve.
 */

typedef struct {
    Vehicle vehicle;
    int effective_priority;
} PQItem;

typedef struct {
    PQItem *items;
    size_t size;
    size_t capacity;
    /* Instrumentation for live DSA visualizer */
    char last_op[16];
    int last_affected_idx;
    uint32_t last_swaps;
    uint32_t last_comparisons;
} PriorityQueue;

/* Initialize min-heap with initial capacity. Time: O(1) */
bool pq_init(PriorityQueue *pq, size_t initial_capacity);

/* Free internal heap array. Time: O(1) */
void pq_destroy(PriorityQueue *pq);

/* Clear all items without freeing array. Time: O(1) */
void pq_clear(PriorityQueue *pq);

/* Push a vehicle into the min-heap and sift up. Time: O(log n) */
bool pq_push(PriorityQueue *pq, Vehicle v);

/* Pop highest-priority (minimum key) vehicle and sift down. Time: O(log n) */
bool pq_pop(PriorityQueue *pq, Vehicle *out);

/* Peek at highest-priority vehicle without removing. Time: O(1) */
bool pq_peek(const PriorityQueue *pq, Vehicle *out);

/* Update ETA for a specific vehicle_id and restore heap property. Time: O(n) */
bool pq_update_eta(PriorityQueue *pq, uint32_t vehicle_id, float new_eta);

/* Remove a specific vehicle by id and restore heap property. Time: O(n) */
bool pq_remove_by_id(PriorityQueue *pq, uint32_t vehicle_id, Vehicle *out);

/* Rebuild min-heap bottom-up using Floyd's algorithm. Time: O(n) */
void pq_heapify(PriorityQueue *pq);

/* Apply aging: entries waiting >= age_threshold get effective_priority reduced by boost_amount (min 0). Re-heapifies bottom-up. Time: O(n) */
int pq_apply_aging(PriorityQueue *pq, uint32_t current_tick, uint32_t age_threshold, int boost_amount);

/* Check if empty. Time: O(1) */
bool pq_is_empty(const PriorityQueue *pq);

/* Return number of elements. Time: O(1) */
size_t pq_size(const PriorityQueue *pq);

#endif /* PRIORITY_QUEUE_H */
