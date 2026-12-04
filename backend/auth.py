from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import os
import time
import logging
from collections import defaultdict

logger = logging.getLogger(__name__)

# JWT settings
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "your-secret-key-change-in-production-please")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# ===========================================================================
# SECURITY: Rate limiting for auth endpoints (brute-force protection)
# ===========================================================================
_rate_limit_store = defaultdict(list)  # ip -> [timestamp, ...]
RATE_LIMIT_WINDOW = 300   # 5 minutes
RATE_LIMIT_MAX_ATTEMPTS = 10  # max 10 attempts per window
RATE_LIMIT_LOCKOUT = 900  # 15-minute lockout after exceeding
_lockout_store = {}  # ip -> lockout_until_timestamp


def check_rate_limit(ip: str) -> bool:
    """Check if IP is rate limited. Returns True if allowed, raises 429 if blocked."""
    now = time.time()

    # Check lockout first
    if ip in _lockout_store:
        if now < _lockout_store[ip]:
            raise HTTPException(
                status_code=429,
                detail=f"Too many attempts. Try again in {int(_lockout_store[ip] - now)} seconds."
            )
        else:
            del _lockout_store[ip]

    # Clean old entries
    _rate_limit_store[ip] = [t for t in _rate_limit_store[ip] if now - t < RATE_LIMIT_WINDOW]

    if len(_rate_limit_store[ip]) >= RATE_LIMIT_MAX_ATTEMPTS:
        _lockout_store[ip] = now + RATE_LIMIT_LOCKOUT
        logger.warning(f"SECURITY: Rate limit lockout for IP {ip} ({RATE_LIMIT_MAX_ATTEMPTS} attempts in {RATE_LIMIT_WINDOW}s)")
        raise HTTPException(
            status_code=429,
            detail=f"Too many login attempts. Account locked for {RATE_LIMIT_LOCKOUT // 60} minutes."
        )

    _rate_limit_store[ip].append(now)
    return True


def clear_rate_limit(ip: str):
    """Clear rate limit on successful login."""
    _rate_limit_store.pop(ip, None)
    _lockout_store.pop(ip, None)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify password against hash"""
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    """Hash a password"""
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Create JWT access token"""
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({
        "exp": expire,
        "iat": datetime.utcnow().timestamp()  # SECURITY: Include issued-at for token revocation
    })
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(token: str) -> dict:
    """Verify JWT token and return payload"""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )

# Lazy DB import to avoid circular imports
_db_ref = None
def _get_db():
    global _db_ref
    if _db_ref is None:
        from motor.motor_asyncio import AsyncIOMotorClient
        mongo_url = os.getenv("MONGODB_URI") or os.getenv("MONGODB_URL", "mongodb://localhost:27017")
        db_name = os.getenv("MONGODB_DB_NAME", "iptv_billing")
        _db_ref = AsyncIOMotorClient(mongo_url)[db_name]
    return _db_ref


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    """Get current user from JWT token"""
    token = credentials.credentials
    payload = verify_token(token)
    
    user_id = payload.get("sub")
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials"
        )
    
    # SECURITY: Check if token was issued before a password change (invalidate old tokens)
    token_iat = payload.get("iat")
    if token_iat and user_id:
        try:
            from bson import ObjectId
            db = _get_db()
            user = await db.users.find_one({"_id": ObjectId(user_id)}, {"password_changed_at": 1})
            if user and user.get("password_changed_at"):
                pwd_changed_ts = user["password_changed_at"].timestamp()
                if float(token_iat) < pwd_changed_ts:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Session expired due to password change. Please log in again."
                    )
        except HTTPException:
            raise
        except Exception as e:
            # Don't block auth if DB check fails — log and continue
            logger.warning(f"JWT revocation check failed: {e}")
    
    return payload

async def get_current_admin_user(current_user: dict = Depends(get_current_user)):
    """Verify user is admin"""
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user


async def get_current_staff_user(current_user: dict = Depends(get_current_user)):
    """Verify user is admin or staff"""
    if current_user.get("role") not in ("admin", "staff"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user
