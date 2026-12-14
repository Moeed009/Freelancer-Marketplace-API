"""Lightweight key-value cache with optional Redis backend and in-memory fallback."""

from __future__ import annotations

import logging
import threading
import time

from app.core.config import settings

logger = logging.getLogger(__name__)


class CacheBackend:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._store: dict[str, tuple[str, float]] = {}
        self._redis = None
        if settings.REDIS_URL:
            try:
                import redis  # type: ignore

                self._redis = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
                self._redis.ping()
                logger.info("Connected to Redis cache backend.")
            except Exception as exc:
                logger.warning("Redis unavailable (%s); falling back to in-memory cache.", exc)
                self._redis = None

    def _prune(self, now: float) -> None:
        expired = [k for k, (_, exp) in self._store.items() if exp <= now]
        for k in expired:
            self._store.pop(k, None)

    def set(self, key: str, value: str, ttl_seconds: int) -> None:
        if ttl_seconds <= 0:
            return
        if self._redis is not None:
            try:
                self._redis.setex(key, ttl_seconds, value)
                return
            except Exception:
                pass
        now = time.time()
        with self._lock:
            self._prune(now)
            self._store[key] = (value, now + ttl_seconds)

    def get(self, key: str) -> str | None:
        if self._redis is not None:
            try:
                return self._redis.get(key)
            except Exception:
                pass
        now = time.time()
        with self._lock:
            self._prune(now)
            item = self._store.get(key)
            return item[0] if item else None

    def exists(self, key: str) -> bool:
        return self.get(key) is not None

    def delete(self, key: str) -> None:
        if self._redis is not None:
            try:
                self._redis.delete(key)
            except Exception:
                pass
        with self._lock:
            self._store.pop(key, None)


cache = CacheBackend()
