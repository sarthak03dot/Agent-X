from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime

class UserBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None

class UserCreate(UserBase):
    password: str

class UserInDB(UserBase):
    hashed_password: str
    created_at: datetime = datetime.utcnow()

class UserOut(UserBase):
    id: str

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

class UsageRecord(BaseModel):
    user_id: Optional[str] = None  # None for guests (IP based)
    ip_address: str
    date: str  # YYYY-MM-DD
    chat_count: int = 0
    voice_count: int = 0
