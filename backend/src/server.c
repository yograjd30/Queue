#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "../vendor/mongoose.h"
#include "simulation.h"
#include "json_out.h"

static volatile int s_signo = 0;
static Simulation g_sim;

static void signal_handler(int signo) {
    s_signo = signo;
}

#define CORS_HEADERS \
    "Content-Type: application/json\r\n" \
    "Access-Control-Allow-Origin: *\r\n" \
    "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" \
    "Access-Control-Allow-Headers: Content-Type\r\n"

static void send_json(struct mg_connection *c, int status, const char *json) {
    mg_http_reply(c, status, CORS_HEADERS, "%s", json ? json : "{}");
}

static LaneDir parse_lane(const char *s) {
    if (!s) return LANE_NORTH;
    if (s[0] == 'E' || s[0] == 'e' || s[0] == '1') return LANE_EAST;
    if (s[0] == 'S' || s[0] == 's' || s[0] == '2') return LANE_SOUTH;
    if (s[0] == 'W' || s[0] == 'w' || s[0] == '3') return LANE_WEST;
    return LANE_NORTH;
}

static VehicleType parse_vehicle_type(const char *s, VehicleType fallback) {
    if (!s) return fallback;
    if (strcmp(s, "ambulance") == 0) return VEH_AMBULANCE;
    if (strcmp(s, "fire_truck") == 0 || strcmp(s, "fire") == 0) return VEH_FIRE_TRUCK;
    if (strcmp(s, "police") == 0) return VEH_POLICE;
    if (strcmp(s, "regular") == 0) return VEH_REGULAR;
    return fallback;
}

static bool is_method(struct mg_http_message *hm, const char *method) {
    return mg_strcmp(hm->method, mg_str(method)) == 0;
}

static void handle_http(struct mg_connection *c, int ev, void *ev_data) {
    if (ev != MG_EV_HTTP_MSG) return;
    struct mg_http_message *hm = (struct mg_http_message *)ev_data;

    if (is_method(hm, "OPTIONS")) {
        mg_http_reply(c, 204, CORS_HEADERS, "");
        return;
    }

    if (mg_match(hm->uri, mg_str("/api/state"), NULL) && is_method(hm, "GET")) {
        char *json = json_serialize_state(&g_sim);
        send_json(c, 200, json);
        free(json);
    } else if (mg_match(hm->uri, mg_str("/api/metrics"), NULL) && is_method(hm, "GET")) {
        char *json = json_serialize_metrics(&g_sim);
        send_json(c, 200, json);
        free(json);
    } else if (mg_match(hm->uri, mg_str("/api/events"), NULL) && is_method(hm, "GET")) {
        char *json = json_serialize_events(&g_sim);
        send_json(c, 200, json);
        free(json);
    } else if (mg_match(hm->uri, mg_str("/api/sim/start"), NULL) && is_method(hm, "POST")) {
        g_sim.running = true;
        send_json(c, 200, "{\"ok\":true,\"running\":true}");
    } else if (mg_match(hm->uri, mg_str("/api/sim/pause"), NULL) && is_method(hm, "POST")) {
        g_sim.running = false;
        send_json(c, 200, "{\"ok\":true,\"running\":false}");
    } else if (mg_match(hm->uri, mg_str("/api/sim/reset"), NULL) && is_method(hm, "POST")) {
        g_sim.running = false;
        sim_reset(&g_sim);
        send_json(c, 200, "{\"ok\":true}");
    } else if (mg_match(hm->uri, mg_str("/api/sim/step"), NULL) && is_method(hm, "POST")) {
        sim_step(&g_sim);
        char *json = json_serialize_state(&g_sim);
        send_json(c, 200, json);
        free(json);
    } else if (mg_match(hm->uri, mg_str("/api/config"), NULL) && is_method(hm, "POST")) {
        double dval = 0.0;
        bool need_reset = false;
        if (mg_json_get_num(hm->body, "$.arrivalRate", &dval)) {
            if (dval >= 0.1 && dval <= 10.0) g_sim.config.arrival_rate = (float)dval;
        }
        if (mg_json_get_num(hm->body, "$.speed", &dval)) {
            if (dval >= 0.25 && dval <= 10.0) g_sim.config.speed = (float)dval;
        }
        if (mg_json_get_num(hm->body, "$.numIntersections", &dval)) {
            int n = (int)dval;
            if (n >= 1 && n <= MAX_INTERSECTIONS && n != g_sim.config.num_intersections) {
                g_sim.config.num_intersections = n;
                need_reset = true;
            }
        }
        if (mg_json_get_num(hm->body, "$.seed", &dval)) {
            uint32_t s = (uint32_t)dval;
            if (s > 0 && s != g_sim.config.seed) {
                g_sim.config.seed = s;
                need_reset = true;
            }
        }
        char *mode_str = mg_json_get_str(hm->body, "$.mode");
        if (mode_str) {
            if (strcmp(mode_str, "fixed") == 0) g_sim.config.mode = SIM_MODE_FIXED;
            else if (strcmp(mode_str, "smart") == 0) g_sim.config.mode = SIM_MODE_SMART;
            free(mode_str);
        }
        if (need_reset) {
            sim_reset(&g_sim);
        }
        send_json(c, 200, "{\"ok\":true}");
    } else if ((mg_match(hm->uri, mg_str("/api/vehicle"), NULL) ||
                mg_match(hm->uri, mg_str("/api/emergency"), NULL)) && is_method(hm, "POST")) {
        bool is_emerg_ep = mg_match(hm->uri, mg_str("/api/emergency"), NULL);
        double d_inter = 0.0;
        int inter_id = 0;
        if (mg_json_get_num(hm->body, "$.intersection", &d_inter)) {
            inter_id = (int)d_inter;
        }
        char *lane_str = mg_json_get_str(hm->body, "$.lane");
        LaneDir lane = parse_lane(lane_str);
        free(lane_str);

        char *type_str = mg_json_get_str(hm->body, "$.type");
        VehicleType vtype = parse_vehicle_type(type_str, is_emerg_ep ? VEH_AMBULANCE : VEH_REGULAR);
        free(type_str);

        bool ok = sim_spawn_vehicle(&g_sim, inter_id, lane, vtype);
        send_json(c, ok ? 200 : 400, ok ? "{\"ok\":true}" : "{\"ok\":false,\"error\":\"invalid spawn params\"}");
    } else if (mg_match(hm->uri, mg_str("/api/scenario"), NULL) && is_method(hm, "POST")) {
        char *name = mg_json_get_str(hm->body, "$.name");
        bool ok = name ? sim_apply_scenario(&g_sim, name) : false;
        free(name);
        send_json(c, ok ? 200 : 400, ok ? "{\"ok\":true}" : "{\"ok\":false,\"error\":\"unknown scenario\"}");
    } else if (mg_match(hm->uri, mg_str("/api/compare"), NULL) && is_method(hm, "GET")) {
        uint32_t ticks = 1500;
        uint32_t seeds[10] = { 42u, 101u, 202u, 303u, 404u };
        int num_seeds = 5;

        char buf[64];
        if (mg_http_get_var(&hm->query, "ticks", buf, sizeof(buf)) > 0) {
            long t = strtol(buf, NULL, 10);
            if (t >= 100 && t <= 10000) ticks = (uint32_t)t;
        }
        if (mg_http_get_var(&hm->query, "seeds", buf, sizeof(buf)) > 0) {
            int count = 0;
            char *p = buf;
            while (*p && count < 10) {
                long s = strtol(p, &p, 10);
                if (s > 0) seeds[count++] = (uint32_t)s;
                if (*p == ',') p++;
                else break;
            }
            if (count > 0) num_seeds = count;
        }

        SimMetrics m_fixed, m_smart;
        sim_compare_multi(seeds, num_seeds, g_sim.config.num_intersections,
                          g_sim.config.arrival_rate, ticks, &m_fixed, &m_smart);

        SimMetrics fixed_rates[4], smart_rates[4];
        for (int r = 0; r < 4; r++) {
            sim_compare_multi(seeds, num_seeds, g_sim.config.num_intersections,
                              (float)(r + 1), ticks, &fixed_rates[r], &smart_rates[r]);
        }

        char *json = json_serialize_compare_multi(&m_fixed, &m_smart, seeds, num_seeds,
                                                  ticks, fixed_rates, smart_rates);
        send_json(c, 200, json);
        free(json);
    } else {
        send_json(c, 404, "{\"error\":\"not found\"}");
    }
}

int main(int argc, char **argv) {
    const char *listen_url = "http://127.0.0.1:8080";
    if (argc > 1) listen_url = argv[1];

    signal(SIGINT, signal_handler);
    signal(SIGTERM, signal_handler);

    SimConfig cfg = { 2.0f, 1.0f, 2, 42u, SIM_MODE_SMART };
    if (!sim_init(&g_sim, cfg)) {
        fprintf(stderr, "Failed to initialize simulation\n");
        return 1;
    }
    g_sim.running = true;

    struct mg_mgr mgr;
    mg_mgr_init(&mgr);
    if (mg_http_listen(&mgr, listen_url, handle_http, NULL) == NULL) {
        fprintf(stderr, "Failed to listen on %s\n", listen_url);
        mg_mgr_free(&mgr);
        sim_destroy(&g_sim);
        return 1;
    }

    printf("SignalSense C11 Server listening on %s\n", listen_url);
    fflush(stdout);

    uint64_t last_tick_ms = mg_millis();
    while (s_signo == 0) {
        mg_mgr_poll(&mgr, 20);
        if (g_sim.running) {
            uint64_t now = mg_millis();
            uint64_t interval_ms = (uint64_t)(200.0f / g_sim.config.speed);
            if (interval_ms < 20) interval_ms = 20;
            if (now - last_tick_ms >= interval_ms) {
                sim_step(&g_sim);
                last_tick_ms = now;
            }
        } else {
            last_tick_ms = mg_millis();
        }
    }

    mg_mgr_free(&mgr);
    sim_destroy(&g_sim);
    printf("SignalSense Server stopped cleanly.\n");
    return 0;
}
