import time
from fastapi import Request
from app.core.cache import get_redis
from app.core.exceptions import APIException
from app.core.logging import logger


class RateLimitExceededException(APIException):
    def __init__(self, message: str = "Аз меъёри иҷозатдодашудаи дархостҳо гузаштед. Лутфан каме сабр кунед."):
        super().__init__(
            code="RATE_LIMIT_EXCEEDED",
            message=message,
            status_code=429,
        )


async def check_rate_limit(
    key: str,
    max_requests: int,
    window_seconds: int,
) -> bool:
    """Sliding-window rate limiter backed by Redis."""
    r = await get_redis()
    if not r:
        return True

    now = time.time()
    clear_before = now - window_seconds
    redis_key = f"rate_limit:{key}"

    try:
        pipeline = r.pipeline()
        pipeline.zremrangebyscore(redis_key, 0, clear_before)
        pipeline.zadd(redis_key, {str(now): now})
        pipeline.zcard(redis_key)
        pipeline.expire(redis_key, window_seconds + 5)
        results = await pipeline.execute()

        current_count = results[2]
        return current_count <= max_requests
    except Exception as e:
        logger.warning("rate_limit_check_error", error=str(e))
        return True  # Fail open to avoid blocking legitimate users on Redis issue


def rate_limiter(max_requests: int = 120, window_seconds: int = 60):
    async def dependency(request: Request):
        # Identify by user or client IP
        client_ip = request.client.host if request.client else "unknown"
        user_id = getattr(request.state, "user_id", None)
        identifier = f"user:{user_id}" if user_id else f"ip:{client_ip}"
        path = request.url.path

        allowed = await check_rate_limit(f"{identifier}:{path}", max_requests, window_seconds)
        if not allowed:
            raise RateLimitExceededException()

    return dependency
