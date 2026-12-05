#ifndef QUEUE_H
#define QUEUE_H

#include <stdbool.h>
#include <stddef.h>
#include "vehicle.h"

/*
 * Linked-list FIFO Queue implemented from scratch.
 * Used for: Per-lane waiting regular vehicle queues (N, E, S, W) at each intersection.
 */

typedef struct QueueNode {
    Vehicle data;
    struct QueueNode *next;
} QueueNode;

typedef struct {
    QueueNode *head;
    QueueNode *tail;
    size_t size;
} Queue;

/* Initialize an empty queue. Time: O(1) */
void queue_init(Queue *q);

/* Free all nodes in the queue. Time: O(n) */
void queue_destroy(Queue *q);

/* Enqueue a vehicle at the tail of the queue. Returns false on allocation failure. Time: O(1) */
bool queue_enqueue(Queue *q, Vehicle v);

/* Dequeue the front vehicle into *out (if non-NULL). Returns false if empty. Time: O(1) */
bool queue_dequeue(Queue *q, Vehicle *out);

/* Peek at the front vehicle without removing it. Returns false if empty. Time: O(1) */
bool queue_peek(const Queue *q, Vehicle *out);

/* Check if queue is empty. Time: O(1) */
bool queue_is_empty(const Queue *q);

/* Return number of elements in the queue. Time: O(1) */
size_t queue_size(const Queue *q);

/* Copy up to max_count elements (front-to-back) into out_arr. Returns count copied. Time: O(min(n, max_count)) */
size_t queue_to_array(const Queue *q, Vehicle *out_arr, size_t max_count);

#endif /* QUEUE_H */
