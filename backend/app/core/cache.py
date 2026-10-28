import asyncio
import json
from typing import Any, Optional
import redis.asyncio as aioredis
from app.core.config import settings
from app.core.logging import logger

redis_client: Optional[aioredis.Redis] = None
_client_loop: Optional[asyncio.AbstractEventLoop] = None


async def get_redis() -> Optional[aioredis.Redis]:
    global redis_client, _client_loop
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        return None

    if redis_client is not None and _client_loop != current_loop:
        try:
            await redis_client.aclose()
        except Exception:
            pass
        redis_client = None
        _client_loop = None

    if redis_client is None:
        try:
            redis_client = aioredis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
            )
            _client_loop = current_loop
            await redis_client.ping()
            logger.info("redis_connected", url=settings.REDIS_URL)
        except Exception as e:
            logger.warning("redis_connection_failed", error=str(e))
            redis_client = None
            _client_loop = None

    return redis_client


async def init_cache():
    await get_redis()


async def close_cache():
    global redis_client, _client_loop
    if redis_client:
        try:
            await redis_client.aclose()
        except Exception:
            pass
        redis_client = None
        _client_loop = None


async def get_cache(key: str) -> Optional[Any]:
    r = await get_redis()
    if not r:
        return None
    try:
        data = await r.get(key)
        if data:
            return json.loads(data)
    except Exception as e:
        logger.warning("cache_read_failed", key=key, error=str(e))
    return None


async def set_cache(key: str, value: Any, ttl_seconds: int = 300) -> bool:
    r = await get_redis()
    if not r:
        return False
    try:
        dumped = json.dumps(value, default=str)
        await r.set(key, dumped, ex=ttl_seconds)
        return True
    except Exception as e:
        logger.warning("cache_write_failed", key=key, error=str(e))
        return False


async def delete_cache(key: str) -> bool:
    r = await get_redis()
    if not r:
        return False
    try:
        await r.delete(key)
        return True
    except Exception as e:
        logger.warning("cache_delete_failed", key=key, error=str(e))
        return False


async def delete_cache_pattern(pattern: str) -> int:
    r = await get_redis()
    if not r:
        return 0
    try:
        keys = []
        async for key in r.scan_iter(match=pattern):
            keys.append(key)
        if keys:
            return await r.delete(*keys)
    except Exception as e:
        logger.warning("cache_delete_pattern_failed", pattern=pattern, error=str(e))
    return 0


class CacheClient:
    async def get(self, key: str) -> Optional[str]:
        r = await get_redis()
        if not r:
            return None
        return await r.get(key)

    async def set(self, key: str, value: str, expire_seconds: Optional[int] = None) -> bool:
        r = await get_redis()
        if not r:
            return False
        await r.set(key, value, ex=expire_seconds)
        return True

    async def delete(self, *keys: str) -> bool:
        r = await get_redis()
        if not r or not keys:
            return False
        await r.delete(*keys)
        return True

    async def close(self) -> None:
        await close_cache()


cache_client = CacheClient()
