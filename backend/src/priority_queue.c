#include "priority_queue.h"
#include <stdlib.h>
#include <string.h>
#include <stdio.h>

static bool pq_less(PriorityQueue *pq, const PQItem *a, const PQItem *b) {
    if (pq) pq->last_comparisons++;
    if (a->effective_priority != b->effective_priority) {
        return a->effective_priority < b->effective_priority;
    }
    if (a->vehicle.eta_ticks != b->vehicle.eta_ticks) {
        return a->vehicle.eta_ticks < b->vehicle.eta_ticks;
    }
    if (a->vehicle.arrival_tick != b->vehicle.arrival_tick) {
        return a->vehicle.arrival_tick < b->vehicle.arrival_tick;
    }
    return a->vehicle.id < b->vehicle.id;
}

static void pq_swap(PriorityQueue *pq, PQItem *a, PQItem *b) {
    if (pq) pq->last_swaps++;
    PQItem tmp = *a;
    *a = *b;
    *b = tmp;
}

/* Time: O(log n) */
static size_t pq_sift_up(PriorityQueue *pq, size_t idx) {
    while (idx > 0) {
        size_t parent = (idx - 1) / 2;
        if (pq_less(pq, &pq->items[idx], &pq->items[parent])) {
            pq_swap(pq, &pq->items[idx], &pq->items[parent]);
            idx = parent;
        } else {
            break;
        }
    }
    return idx;
}

/* Time: O(log n) */
static size_t pq_sift_down(PriorityQueue *pq, size_t idx) {
    while (true) {
        size_t left = 2 * idx + 1;
        size_t right = 2 * idx + 2;
        size_t smallest = idx;

        if (left < pq->size && pq_less(pq, &pq->items[left], &pq->items[smallest])) {
            smallest = left;
        }
        if (right < pq->size && pq_less(pq, &pq->items[right], &pq->items[smallest])) {
            smallest = right;
        }
        if (smallest != idx) {
            pq_swap(pq, &pq->items[idx], &pq->items[smallest]);
            idx = smallest;
        } else {
            break;
        }
    }
    return idx;
}

/* Time: O(1) */
bool pq_init(PriorityQueue *pq, size_t initial_capacity) {
    if (!pq) return false;
    if (initial_capacity == 0) initial_capacity = 16;
    pq->items = (PQItem *)malloc(initial_capacity * sizeof(PQItem));
    if (!pq->items) return false;
    pq->size = 0;
    pq->capacity = initial_capacity;
    snprintf(pq->last_op, sizeof(pq->last_op), "init");
    pq->last_affected_idx = -1;
    pq->last_swaps = 0;
    pq->last_comparisons = 0;
    return true;
}

/* Time: O(1) */
void pq_destroy(PriorityQueue *pq) {
    if (!pq) return;
    free(pq->items);
    pq->items = NULL;
    pq->size = 0;
    pq->capacity = 0;
    snprintf(pq->last_op, sizeof(pq->last_op), "none");
    pq->last_affected_idx = -1;
    pq->last_swaps = 0;
    pq->last_comparisons = 0;
}

/* Time: O(1) */
void pq_clear(PriorityQueue *pq) {
    if (!pq) return;
    pq->size = 0;
    snprintf(pq->last_op, sizeof(pq->last_op), "clear");
    pq->last_affected_idx = -1;
    pq->last_swaps = 0;
    pq->last_comparisons = 0;
}

/* Time: O(log n) amortized */
bool pq_push(PriorityQueue *pq, Vehicle v) {
    if (!pq) return false;
    if (pq->size == pq->capacity) {
        size_t new_cap = pq->capacity * 2;
        PQItem *new_items = (PQItem *)realloc(pq->items, new_cap * sizeof(PQItem));
        if (!new_items) return false;
        pq->items = new_items;
        pq->capacity = new_cap;
    }

    pq->last_swaps = 0;
    pq->last_comparisons = 0;

    PQItem item;
    item.vehicle = v;
    item.effective_priority = v.priority;
    pq->items[pq->size] = item;
    size_t final_idx = pq_sift_up(pq, pq->size);
    pq->size++;
    snprintf(pq->last_op, sizeof(pq->last_op), "push");
    pq->last_affected_idx = (int)final_idx;
    return true;
}

/* Time: O(log n) */
bool pq_pop(PriorityQueue *pq, Vehicle *out) {
    if (!pq || pq->size == 0) return false;
    if (out) {
        *out = pq->items[0].vehicle;
    }
    pq->last_swaps = 0;
    pq->last_comparisons = 0;
    pq->size--;
    if (pq->size > 0) {
        pq->items[0] = pq->items[pq->size];
        size_t final_idx = pq_sift_down(pq, 0);
        pq->last_affected_idx = (int)final_idx;
    } else {
        pq->last_affected_idx = -1;
    }
    snprintf(pq->last_op, sizeof(pq->last_op), "pop");
    return true;
}

/* Time: O(1) */
bool pq_peek(const PriorityQueue *pq, Vehicle *out) {
    if (!pq || pq->size == 0) return false;
    if (out) {
        *out = pq->items[0].vehicle;
    }
    return true;
}

/* Time: O(n) */
bool pq_update_eta(PriorityQueue *pq, uint32_t vehicle_id, float new_eta) {
    if (!pq) return false;
    for (size_t i = 0; i < pq->size; i++) {
        if (pq->items[i].vehicle.id == vehicle_id) {
            float old_eta = pq->items[i].vehicle.eta_ticks;
            pq->items[i].vehicle.eta_ticks = new_eta;
            if (new_eta < old_eta) {
                pq_sift_up(pq, i);
            } else if (new_eta > old_eta) {
                pq_sift_down(pq, i);
            }
            return true;
        }
    }
    return false;
}

/* Time: O(n) */
bool pq_remove_by_id(PriorityQueue *pq, uint32_t vehicle_id, Vehicle *out) {
    if (!pq || pq->size == 0) return false;
    for (size_t i = 0; i < pq->size; i++) {
        if (pq->items[i].vehicle.id == vehicle_id) {
            if (out) {
                *out = pq->items[i].vehicle;
            }
            pq->last_swaps = 0;
            pq->last_comparisons = 0;
            pq->size--;
            if (i < pq->size) {
                pq->items[i] = pq->items[pq->size];
                pq_sift_up(pq, i);
                pq_sift_down(pq, i);
            }
            snprintf(pq->last_op, sizeof(pq->last_op), "remove");
            pq->last_affected_idx = (int)i;
            return true;
        }
    }
    return false;
}

/* Time: O(n) - Floyd's bottom-up heapify */
void pq_heapify(PriorityQueue *pq) {
    if (!pq) return;
    pq->last_swaps = 0;
    pq->last_comparisons = 0;
    for (size_t i = pq->size / 2; i > 0; i--) {
        pq_sift_down(pq, i - 1);
    }
    snprintf(pq->last_op, sizeof(pq->last_op), "reorder");
    pq->last_affected_idx = pq->size > 0 ? 0 : -1;
}

/* Time: O(n) - scans items and performs Floyd's bottom-up heapify */
int pq_apply_aging(PriorityQueue *pq, uint32_t current_tick, uint32_t age_threshold, int boost_amount) {
    if (!pq || pq->size == 0 || boost_amount <= 0) return 0;
    int boosted = 0;
    pq->last_swaps = 0;
    pq->last_comparisons = 0;
    for (size_t i = 0; i < pq->size; i++) {
        uint32_t ref_tick = pq->items[i].vehicle.last_aged_tick > 0
                            ? pq->items[i].vehicle.last_aged_tick
                            : pq->items[i].vehicle.arrival_tick;
        if (current_tick >= ref_tick && (current_tick - ref_tick) >= age_threshold) {
            if (pq->items[i].effective_priority > 0) {
                pq->items[i].effective_priority -= boost_amount;
                if (pq->items[i].effective_priority < 0) {
                    pq->items[i].effective_priority = 0;
                }
                pq->items[i].vehicle.priority = pq->items[i].effective_priority;
                pq->items[i].vehicle.last_aged_tick = current_tick;
                boosted++;
            }
        }
    }
    if (boosted > 0) {
        for (size_t i = pq->size / 2; i > 0; i--) {
            pq_sift_down(pq, i - 1);
        }
        snprintf(pq->last_op, sizeof(pq->last_op), "aging");
        pq->last_affected_idx = 0;
    }
    return boosted;
}

/* Time: O(1) */
bool pq_is_empty(const PriorityQueue *pq) {
    return !pq || pq->size == 0;
}

/* Time: O(1) */
size_t pq_size(const PriorityQueue *pq) {
    return pq ? pq->size : 0;
}
