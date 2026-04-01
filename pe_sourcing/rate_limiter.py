"""
Sliding-window rate limiter: 600 requests per 300 seconds.
Hard limit — non-negotiable. Every CH API call must pass through acquire().
"""

import asyncio
import time
from collections import deque


class RateLimiter:
    def __init__(self, max_requests: int = 600, window_seconds: float = 300.0):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._timestamps: deque[float] = deque()
        self._lock = asyncio.Lock()

    async def acquire(self) -> None:
        async with self._lock:
            now = time.monotonic()
            cutoff = now - self.window_seconds

            # Purge timestamps outside the sliding window
            while self._timestamps and self._timestamps[0] < cutoff:
                self._timestamps.popleft()

            if len(self._timestamps) >= self.max_requests:
                # Wait until the oldest request falls out of the window
                sleep_for = self._timestamps[0] - cutoff
                if sleep_for > 0:
                    await asyncio.sleep(sleep_for)
                    # Re-purge after sleeping
                    now = time.monotonic()
                    cutoff = now - self.window_seconds
                    while self._timestamps and self._timestamps[0] < cutoff:
                        self._timestamps.popleft()

            self._timestamps.append(time.monotonic())

    @property
    def remaining(self) -> int:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        active = sum(1 for ts in self._timestamps if ts >= cutoff)
        return max(0, self.max_requests - active)


# Singleton
rate_limiter = RateLimiter()
