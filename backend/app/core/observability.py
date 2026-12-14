from collections import deque
from threading import RLock
import math


class MetricsRegistry:
    """Lightweight in-process latency, status, and analytics registry."""

    def __init__(self, max_samples_per_route: int = 200) -> None:
        self._lock = RLock()
        self._max_samples = max_samples_per_route
        self._requests_total = 0
        self._status_buckets: dict[str, int] = {"2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0}
        self._rate_limited_total = 0
        self._route_latencies: dict[str, deque[float]] = {}
        self._route_counts: dict[str, int] = {}
        self._route_errors: dict[str, int] = {}
        self._counters: dict[str, int] = {}

    def record_request(self, route_key: str, status_code: int, latency_ms: float) -> None:
        with self._lock:
            self._requests_total += 1
            bucket = f"{status_code // 100}xx"
            if bucket in self._status_buckets:
                self._status_buckets[bucket] += 1
            if status_code == 429:
                self._rate_limited_total += 1

            self._route_counts[route_key] = self._route_counts.get(route_key, 0) + 1
            if status_code >= 500:
                self._route_errors[route_key] = self._route_errors.get(route_key, 0) + 1

            samples = self._route_latencies.get(route_key)
            if samples is None:
                samples = deque(maxlen=self._max_samples)
                self._route_latencies[route_key] = samples
            samples.append(latency_ms)

    def increment_counter(self, name: str, amount: int = 1) -> None:
        with self._lock:
            self._counters[name] = self._counters.get(name, 0) + amount

    def snapshot(self) -> dict[str, object]:
        with self._lock:
            routes: dict[str, dict[str, object]] = {}
            for route, count in sorted(self._route_counts.items()):
                samples = sorted(self._route_latencies.get(route, ()))
                avg_ms = sum(samples) / len(samples) if samples else 0.0
                p95_idx = min(len(samples) - 1, max(0, math.ceil(0.95 * len(samples)) - 1))
                p95_ms = samples[p95_idx] if samples else 0.0
                routes[route] = {
                    "count": count,
                    "errors": self._route_errors.get(route, 0),
                    "avg_latency_ms": round(avg_ms, 2),
                    "p95_latency_ms": round(p95_ms, 2),
                }

            return {
                "requests_total": self._requests_total,
                "status_buckets": dict(self._status_buckets),
                "rate_limited_total": self._rate_limited_total,
                "analytics_counters": dict(self._counters),
                "routes": routes,
            }

    def reset(self) -> None:
        with self._lock:
            self._requests_total = 0
            self._status_buckets = {"2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0}
            self._rate_limited_total = 0
            self._route_latencies.clear()
            self._route_counts.clear()
            self._route_errors.clear()
            self._counters.clear()


_METRICS = MetricsRegistry()


def get_metrics_registry() -> MetricsRegistry:
    """Return global in-process metrics registry."""
    return _METRICS
