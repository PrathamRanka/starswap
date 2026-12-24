# Monitoring and starter SLOs

StarSwap exposes Prometheus-format metrics from two processes:

- API: `GET /metrics` on port 5000. Configure `METRICS_TOKEN` to enable it. Requests without the bearer token receive 401; if the token is unset the endpoint returns 404.
- Worker: `GET /metrics` on port 5001. This listener is intended for the private application network only. Do not publish the port or route it through Caddy.

The API and worker metrics are process-local. Scrape every replica separately and preserve the `instance` label. Do not put user IDs, repository IDs, request IDs, or raw URL paths into metric labels. HTTP route labels use Express route templates to keep cardinality bounded.

## Configure Prometheus

Copy `prometheus.example.yml` into the Prometheus configuration directory and place the exact API token in the referenced credentials file. Mount `starswap-alerts.yml` at the configured rule path. The example targets `backend:5000` and `worker:5001`, so Prometheus must be attached to a network that can resolve and reach those service names. The worker endpoint has no bearer-token middleware and must remain private.

## Available metric families

- `starswap_http_requests_total`: HTTP responses by method, normalized route, and status.
- `starswap_http_request_duration_ms`: cumulative histogram buckets, sum, and count by method and normalized route.
- `starswap_outbox_events_total`: outbox event outcomes (completed, retry, dead_lettered).
- `starswap_outbox_events`: current pending, processing, and failed event counts.
- `starswap_outbox_event_duration_ms`: time spent processing an outbox event.
- `starswap_job_lease_total` and `starswap_job_runs_total`: scheduled job lease and execution outcomes.
- `starswap_job_duration_ms`: scheduled job execution duration.
- `starswap_process_*`: process uptime and memory gauges.

Histograms are in milliseconds. The HTTP latency histogram uses finite buckets at 5, 10, 25, 50, 100, 250, 500, 1000, 2500, and 5000 ms, plus +Inf. Bucket counts are cumulative, as required by Prometheus.

## Initial operational objectives

These are proposed starting objectives, not measured production guarantees:

| Signal | Initial objective / alert threshold |
| --- | --- |
| API availability | At least 99.5% successful non-5xx responses over a rolling 30-day window |
| API latency | p95 below 750 ms over a 10-minute window |
| API errors | 5xx response ratio below 2% over a 5-minute rate, alert after 10 minutes |
| Outbox dead letters | Zero failed events left unexplained |
| Outbox backlog | Investigate pending count above 100 for 15 minutes |

The alert expressions are starter rules. Tune them after collecting representative staging and production traffic. The 30-day availability objective requires a recording rule or SLO tool and is not calculated by the example alert file.

## Dashboards

A useful first dashboard should include:
1. Request rate and 5xx ratio, grouped by normalized route.
2. p50, p95, and p99 HTTP latency from histogram buckets.
3. Pending, processing, and failed outbox event counts.
4. Outbox event processing duration and outcome rate.
5. Scheduled job lease acquired/skipped counts and job duration.
6. API and worker RSS, heap used, heap total, and uptime.

Avoid treating a single process's memory as total service memory. Sum or facet by Prometheus `instance` to inspect each replica.

## Benchmarking and capacity

Run the k6 scenarios in [performance checks](../performance/README.md) against staging. Record commit SHA, instance type, CPU/memory limits, dataset size, arrival rate, duration, and p50/p95/p99. The included smoke test checks HTTP availability and latency only; it does not establish production throughput or database/write-path capacity.

Scale API and worker processes independently, while keeping PostgreSQL connection pools bounded. Add replicas only after observing saturation in request latency, DB pool wait, queue age/backlog, worker duration, or CPU/memory. Keep PostgreSQL as the source of truth and Redis as shared coordination/cache. Do not introduce Kafka, Redis Cluster, or database replicas without workload measurements that justify the operational cost.

## Trace correlation limitation

Responses include `X-Request-Id` and `X-Trace-Id`. Structured logs can use the request context to correlate events. StarSwap does not currently export OpenTelemetry spans to a collector, so this is request/trace ID correlation rather than end-to-end distributed tracing.
