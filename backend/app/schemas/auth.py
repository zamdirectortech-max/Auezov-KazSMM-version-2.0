from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    locale: str = Field(default="kk", pattern="^(ru|kk|en)$")


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    locale: str
    role: str
    organization_id: str
    workspace_id: str
    email_verified: bool


class AuthResponse(BaseModel):
    user: UserResponse


class MailRequest(BaseModel):
    email: EmailStr


class TokenRequest(BaseModel):
    token: str = Field(min_length=20, max_length=128)


class ResetRequest(TokenRequest):
    password: str = Field(min_length=10, max_length=128)


class ChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    password: str = Field(min_length=10, max_length=128)
