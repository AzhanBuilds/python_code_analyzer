import pytest
from backend.services.rate_limiter import auth_rate_limiter, password_reset_rate_limiter

@pytest.fixture(autouse=True)
def reset_rate_limiters():
    """Ensure in-memory rate limiters start fresh for every unit test."""
    auth_rate_limiter.reset()
    password_reset_rate_limiter.reset()
    yield
    auth_rate_limiter.reset()
    password_reset_rate_limiter.reset()
