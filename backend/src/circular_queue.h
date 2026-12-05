#ifndef CIRCULAR_QUEUE_H
#define CIRCULAR_QUEUE_H

#include <stdbool.h>
#include <stddef.h>

/*
 * Fixed-size array Circular Queue (Ring Buffer) implemented from scratch.
 * Used for:
 *   1. Signal phase ring (NS-green -> NS-yellow -> EW-green -> EW-yellow -> repeat)
 *   2. Event log ring buffer (last 200 events)
 *   3. Rolling window of last 60 ticks of metrics
 */

typedef struct {
    unsigned char *buffer;
    size_t elem_size;
    size_t capacity;
    size_t head;
    size_t tail;
    size_t count;
} CircularQueue;

/* Initialize circular queue with given capacity and element size. Time: O(1) */
bool cq_init(CircularQueue *cq, size_t capacity, size_t elem_size);

/* Free internal buffer. Time: O(1) */
void cq_destroy(CircularQueue *cq);

/* Clear all elements without freeing buffer. Time: O(1) */
void cq_clear(CircularQueue *cq);

/* Enqueue element at tail. Returns false if full. Time: O(1) */
bool cq_enqueue(CircularQueue *cq, const void *elem);

/* Enqueue element at tail; if full, overwrites oldest element and advances head. Time: O(1) */
bool cq_enqueue_overwrite(CircularQueue *cq, const void *elem);

/* Dequeue element from head into *out (if non-NULL). Returns false if empty. Time: O(1) */
bool cq_dequeue(CircularQueue *cq, void *out);

/* Peek at head element without removing it. Returns false if empty. Time: O(1) */
bool cq_peek(const CircularQueue *cq, void *out);

/* Read element at logical offset [0..count-1] from head without removing. Time: O(1) */
bool cq_get_at(const CircularQueue *cq, size_t logical_index, void *out);

/* Rotate front element to back (dequeue + enqueue). Useful for signal phase ring. Time: O(1) */
bool cq_rotate(CircularQueue *cq, void *out_front);

/* Check if empty. Time: O(1) */
bool cq_is_empty(const CircularQueue *cq);

/* Check if full. Time: O(1) */
bool cq_is_full(const CircularQueue *cq);

/* Current number of elements. Time: O(1) */
size_t cq_size(const CircularQueue *cq);

/* Maximum capacity. Time: O(1) */
size_t cq_capacity(const CircularQueue *cq);

#endif /* CIRCULAR_QUEUE_H */
