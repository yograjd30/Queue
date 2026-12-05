#include "queue.h"
#include <stdlib.h>

/* Time: O(1) */
void queue_init(Queue *q) {
    if (!q) return;
    q->head = NULL;
    q->tail = NULL;
    q->size = 0;
}

/* Time: O(n) */
void queue_destroy(Queue *q) {
    if (!q) return;
    QueueNode *curr = q->head;
    while (curr != NULL) {
        QueueNode *next = curr->next;
        free(curr);
        curr = next;
    }
    q->head = NULL;
    q->tail = NULL;
    q->size = 0;
}

/* Time: O(1) */
bool queue_enqueue(Queue *q, Vehicle v) {
    if (!q) return false;
    QueueNode *node = (QueueNode *)malloc(sizeof(QueueNode));
    if (!node) return false;
    node->data = v;
    node->next = NULL;

    if (q->tail == NULL) {
        q->head = node;
        q->tail = node;
    } else {
        q->tail->next = node;
        q->tail = node;
    }
    q->size++;
    return true;
}

/* Time: O(1) */
bool queue_dequeue(Queue *q, Vehicle *out) {
    if (!q || q->head == NULL) return false;
    QueueNode *front = q->head;
    if (out) {
        *out = front->data;
    }
    q->head = front->next;
    if (q->head == NULL) {
        q->tail = NULL;
    }
    free(front);
    q->size--;
    return true;
}

/* Time: O(1) */
bool queue_peek(const Queue *q, Vehicle *out) {
    if (!q || q->head == NULL) return false;
    if (out) {
        *out = q->head->data;
    }
    return true;
}

/* Time: O(1) */
bool queue_is_empty(const Queue *q) {
    return !q || q->size == 0;
}

/* Time: O(1) */
size_t queue_size(const Queue *q) {
    return q ? q->size : 0;
}

/* Time: O(min(n, max_count)) */
size_t queue_to_array(const Queue *q, Vehicle *out_arr, size_t max_count) {
    if (!q || !out_arr || max_count == 0) return 0;
    size_t i = 0;
    const QueueNode *curr = q->head;
    while (curr != NULL && i < max_count) {
        out_arr[i++] = curr->data;
        curr = curr->next;
    }
    return i;
}
