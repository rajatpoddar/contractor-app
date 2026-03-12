from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Date
from sqlalchemy.orm import relationship
from datetime import datetime, date
from database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    email = Column(String, unique=True, index=True)
    mobile_number = Column(String, nullable=True) 
    address = Column(String, nullable=True) # NAYA FIELD
    hashed_password = Column(String)
    role = Column(String) 
    salary_per_month = Column(Float, default=0.0)
    joining_date = Column(Date, default=date.today)

    projects = relationship("Project", back_populates="owner")
    allocations = relationship("UserAllocation", back_populates="user")
    investments = relationship("Finance", back_populates="investor")

class UserAllocation(Base):
    __tablename__ = "user_allocations"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    project_id = Column(Integer, ForeignKey("projects.id"))
    user = relationship("User", back_populates="allocations")
    project = relationship("Project", back_populates="user_allocations")

class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    status = Column(String, default="Planning") 
    total_budget = Column(Float)
    owner_id = Column(Integer, ForeignKey("users.id"))
    owner = relationship("User", back_populates="projects")
    finances = relationship("Finance", back_populates="project")
    logs = relationship("DailyLog", back_populates="project")
    allocations = relationship("WorkerAllocation", back_populates="project")
    user_allocations = relationship("UserAllocation", back_populates="project")

class Finance(Base):
    __tablename__ = "finances"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    investor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    transaction_type = Column(String)
    amount = Column(Float)
    description = Column(String)
    timestamp = Column(DateTime, default=datetime.utcnow)
    project = relationship("Project", back_populates="finances")
    investor = relationship("User", back_populates="investments")

class DailyLog(Base):
    __tablename__ = "daily_logs"
    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"))
    date = Column(DateTime, default=datetime.utcnow)
    work_notes = Column(String)
    photo_url = Column(String, nullable=True)
    project = relationship("Project", back_populates="logs")

class Worker(Base):
    __tablename__ = "workers"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    role = Column(String) 
    daily_wage = Column(Float)
    mobile_number = Column(String, nullable=True) # NAYA FIELD
    address = Column(String, nullable=True) # NAYA FIELD
    profile_photo = Column(String, nullable=True)
    joining_date = Column(Date, default=date.today)
    allocations = relationship("WorkerAllocation", back_populates="worker")
    attendances = relationship("Attendance", back_populates="worker")

class WorkerAllocation(Base):
    __tablename__ = "worker_allocations"
    id = Column(Integer, primary_key=True, index=True)
    worker_id = Column(Integer, ForeignKey("workers.id"))
    project_id = Column(Integer, ForeignKey("projects.id"))
    worker = relationship("Worker", back_populates="allocations")
    project = relationship("Project", back_populates="allocations")

class Attendance(Base):
    __tablename__ = "attendance"
    id = Column(Integer, primary_key=True, index=True)
    worker_id = Column(Integer, ForeignKey("workers.id"))
    project_id = Column(Integer, ForeignKey("projects.id"))
    date = Column(Date, default=date.today)
    status = Column(String) 
    worker = relationship("Worker", back_populates="attendances")

class PaymentRecord(Base):
    __tablename__ = "payment_records"
    id = Column(Integer, primary_key=True, index=True)
    payee_type = Column(String) 
    payee_id = Column(Integer) 
    amount = Column(Float)
    date = Column(Date, default=date.today)
    reference = Column(String)