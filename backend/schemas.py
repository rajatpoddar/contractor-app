from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, date

class UserLogin(BaseModel):
    email: str
    password: str

class UserBase(BaseModel):
    name: str
    email: str
    role: str
    mobile_number: Optional[str] = None
    address: Optional[str] = None # NAYA
    salary_per_month: Optional[float] = 0.0

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    joining_date: date
    class Config:
        from_attributes = True

class UserAllocationCreate(BaseModel):
    user_id: int

class FinanceBase(BaseModel):
    transaction_type: str
    amount: float
    description: str
    investor_id: Optional[int] = None

class FinanceCreate(FinanceBase):
    pass

class FinanceResponse(FinanceBase):
    id: int
    project_id: int
    investor_id: Optional[int] = None
    timestamp: datetime
    class Config:
        from_attributes = True

class DailyLogBase(BaseModel):
    work_notes: str
    photo_url: Optional[str] = None

class DailyLogCreate(DailyLogBase):
    pass

class DailyLogResponse(DailyLogBase):
    id: int
    project_id: int
    date: datetime
    class Config:
        from_attributes = True

class ProjectBase(BaseModel):
    name: str
    total_budget: float
    status: str = "Planning"

class ProjectCreate(ProjectBase):
    pass

class ProjectResponse(ProjectBase):
    id: int
    owner_id: int
    finances: List[FinanceResponse] = []
    logs: List[DailyLogResponse] = []
    class Config:
        from_attributes = True

class WorkerBase(BaseModel):
    name: str
    role: str
    daily_wage: float
    mobile_number: Optional[str] = None # NAYA
    address: Optional[str] = None # NAYA
    profile_photo: Optional[str] = None

class WorkerCreate(WorkerBase):
    pass

class WorkerResponse(WorkerBase):
    id: int
    joining_date: date
    class Config:
        from_attributes = True

class AllocationCreate(BaseModel):
    worker_id: int

class AttendanceCreate(BaseModel):
    worker_id: int
    status: str
    date: date

class AttendanceResponse(BaseModel):
    id: int
    worker_id: int
    project_id: int
    date: date
    status: str
    class Config:
        from_attributes = True

class PaymentCreate(BaseModel):
    payee_type: str
    payee_id: int
    amount: float
    reference: str