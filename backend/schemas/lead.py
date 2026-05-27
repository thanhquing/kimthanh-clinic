"""Marketing lead schemas (landing-page contact form)."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class LeadCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    phone: str = Field(..., min_length=6, max_length=20)
    email: Optional[EmailStr] = None
    message: Optional[str] = Field(None, max_length=2000)
    source: Optional[str] = Field(None, max_length=50)


class LeadResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    phone: str
    email: Optional[str] = None
    message: Optional[str] = None
    source: Optional[str] = None
    created_at: datetime
