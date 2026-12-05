#include "circular_queue.h"
#include <stdlib.h>
#include <string.h>

/* Time: O(1) */
bool cq_init(CircularQueue *cq, size_t capacity, size_t elem_size) {
    if (!cq || capacity == 0 || elem_size == 0) return false;
    cq->buffer = (unsigned char *)calloc(capacity, elem_size);
    if (!cq->buffer) return false;
    cq->elem_size = elem_size;
    cq->capacity = capacity;
    cq->head = 0;
    cq->tail = 0;
    cq->count = 0;
    return true;
}

/* Time: O(1) */
void cq_destroy(CircularQueue *cq) {
    if (!cq) return;
    free(cq->buffer);
    cq->buffer = NULL;
    cq->elem_size = 0;
    cq->capacity = 0;
    cq->head = 0;
    cq->tail = 0;
    cq->count = 0;
}

/* Time: O(1) */
void cq_clear(CircularQueue *cq) {
    if (!cq) return;
    cq->head = 0;
    cq->tail = 0;
    cq->count = 0;
}

/* Time: O(1) */
bool cq_enqueue(CircularQueue *cq, const void *elem) {
    if (!cq || !cq->buffer || !elem) return false;
    if (cq->count == cq->capacity) return false;

    memcpy(cq->buffer + (cq->tail * cq->elem_size), elem, cq->elem_size);
    cq->tail = (cq->tail + 1) % cq->capacity;
    cq->count++;
    return true;
}

/* Time: O(1) */
bool cq_enqueue_overwrite(CircularQueue *cq, const void *elem) {
    if (!cq || !cq->buffer || !elem) return false;

    if (cq->count == cq->capacity) {
        /* Overwrite oldest at head and advance head */
        cq->head = (cq->head + 1) % cq->capacity;
        cq->count--;
    }
    memcpy(cq->buffer + (cq->tail * cq->elem_size), elem, cq->elem_size);
    cq->tail = (cq->tail + 1) % cq->capacity;
    cq->count++;
    return true;
}

/* Time: O(1) */
bool cq_dequeue(CircularQueue *cq, void *out) {
    if (!cq || !cq->buffer || cq->count == 0) return false;

    if (out) {
        memcpy(out, cq->buffer + (cq->head * cq->elem_size), cq->elem_size);
    }
    cq->head = (cq->head + 1) % cq->capacity;
    cq->count--;
    return true;
}

/* Time: O(1) */
bool cq_peek(const CircularQueue *cq, void *out) {
    if (!cq || !cq->buffer || cq->count == 0) return false;
    if (out) {
        memcpy(out, cq->buffer + (cq->head * cq->elem_size), cq->elem_size);
    }
    return true;
}

/* Time: O(1) */
bool cq_get_at(const CircularQueue *cq, size_t logical_index, void *out) {
    if (!cq || !cq->buffer || !out || logical_index >= cq->count) return false;
    size_t physical_idx = (cq->head + logical_index) % cq->capacity;
    memcpy(out, cq->buffer + (physical_idx * cq->elem_size), cq->elem_size);
    return true;
}

/* Time: O(1) */
bool cq_rotate(CircularQueue *cq, void *out_front) {
    if (!cq || !cq->buffer || cq->count == 0) return false;
    if (cq->count == 1) {
        if (out_front) {
            memcpy(out_front, cq->buffer + (cq->head * cq->elem_size), cq->elem_size);
        }
        return true;
    }
    /* Copy front element temporarily into stack buffer or out_front */
    unsigned char *tmp = (unsigned char *)malloc(cq->elem_size);
    if (!tmp) return false;
    memcpy(tmp, cq->buffer + (cq->head * cq->elem_size), cq->elem_size);
    if (out_front) {
        memcpy(out_front, tmp, cq->elem_size);
    }
    cq->head = (cq->head + 1) % cq->capacity;
    cq->count--;
    memcpy(cq->buffer + (cq->tail * cq->elem_size), tmp, cq->elem_size);
    cq->tail = (cq->tail + 1) % cq->capacity;
    cq->count++;
    free(tmp);
    return true;
}

/* Time: O(1) */
bool cq_is_empty(const CircularQueue *cq) {
    return !cq || cq->count == 0;
}

/* Time: O(1) */
bool cq_is_full(const CircularQueue *cq) {
    return cq && cq->count == cq->capacity;
}

/* Time: O(1) */
size_t cq_size(const CircularQueue *cq) {
    return cq ? cq->count : 0;
}

/* Time: O(1) */
size_t cq_capacity(const CircularQueue *cq) {
    return cq ? cq->capacity : 0;
}
