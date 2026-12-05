#ifndef JSON_OUT_H
#define JSON_OUT_H

#include "simulation.h"

/*
 * Hand-written JSON serializer for SignalSense REST API.
 * All returned strings are heap-allocated and must be freed by caller.
 */

char *json_serialize_state(const Simulation *sim);
char *json_serialize_metrics(const Simulation *sim);
char *json_serialize_events(const Simulation *sim);
char *json_serialize_compare(const SimMetrics *fixed_m, const SimMetrics *smart_m, uint32_t seed);

#endif /* JSON_OUT_H */
