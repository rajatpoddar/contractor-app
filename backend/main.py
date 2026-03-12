from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List

import models
import schemas
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)
app = FastAPI(title="BuildMonitor API")

app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

@app.post("/login/", response_model=schemas.UserResponse)
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
    fake_pwd = user.password + "hashed"
    db_user = db.query(models.User).filter(models.User.email == user.email, models.User.hashed_password == fake_pwd).first()
    if not db_user: raise HTTPException(status_code=400, detail="Invalid Email or Password")
    return db_user

@app.post("/users/", response_model=schemas.UserResponse)
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    fake_pwd = user.password + "hashed"
    db_user = models.User(
        name=user.name, email=user.email, role=user.role, 
        mobile_number=user.mobile_number, address=user.address, # NAYA
        hashed_password=fake_pwd, salary_per_month=user.salary_per_month
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.get("/users/", response_model=List[schemas.UserResponse])
def get_all_users(role: str = None, db: Session = Depends(get_db)):
    if role: return db.query(models.User).filter(models.User.role == role).all()
    return db.query(models.User).all()

@app.post("/projects/{project_id}/allocate_user/")
def allocate_user(project_id: int, alloc: schemas.UserAllocationCreate, db: Session = Depends(get_db)):
    existing = db.query(models.UserAllocation).filter(models.UserAllocation.user_id == alloc.user_id, models.UserAllocation.project_id == project_id).first()
    if existing: raise HTTPException(status_code=400, detail="User already assigned")
    db_alloc = models.UserAllocation(user_id=alloc.user_id, project_id=project_id)
    db.add(db_alloc)
    db.commit()
    return {"message": "User allocated"}

@app.get("/users/{user_id}/allocated_projects/", response_model=List[schemas.ProjectResponse])
def get_user_allocated_projects(user_id: int, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user.role == "Admin": return db.query(models.Project).all()
    allocations = db.query(models.UserAllocation).filter(models.UserAllocation.user_id == user_id).all()
    return [alloc.project for alloc in allocations]

@app.post("/users/{user_id}/projects/", response_model=schemas.ProjectResponse)
def create_project(user_id: int, project: schemas.ProjectCreate, db: Session = Depends(get_db)):
    db_project = models.Project(**project.model_dump(), owner_id=user_id)
    db.add(db_project)
    db.commit()
    db.refresh(db_project)
    return db_project

@app.get("/projects/", response_model=List[schemas.ProjectResponse])
def get_projects(db: Session = Depends(get_db)):
    return db.query(models.Project).all()

@app.post("/projects/{project_id}/finances/", response_model=schemas.FinanceResponse)
def add_finance(project_id: int, finance: schemas.FinanceCreate, db: Session = Depends(get_db)):
    db_finance = models.Finance(**finance.model_dump(), project_id=project_id)
    db.add(db_finance)
    db.commit()
    db.refresh(db_finance)
    return db_finance

@app.post("/projects/{project_id}/logs/", response_model=schemas.DailyLogResponse)
def add_log(project_id: int, log: schemas.DailyLogCreate, db: Session = Depends(get_db)):
    db_log = models.DailyLog(**log.model_dump(), project_id=project_id)
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log

@app.post("/workers/", response_model=schemas.WorkerResponse)
def create_worker(worker: schemas.WorkerCreate, db: Session = Depends(get_db)):
    db_worker = models.Worker(**worker.model_dump())
    db.add(db_worker)
    db.commit()
    db.refresh(db_worker)
    return db_worker

@app.get("/workers/", response_model=List[schemas.WorkerResponse])
def get_workers(db: Session = Depends(get_db)):
    return db.query(models.Worker).all()

@app.post("/projects/{project_id}/allocate/")
def allocate_worker(project_id: int, alloc: schemas.AllocationCreate, db: Session = Depends(get_db)):
    db_alloc = models.WorkerAllocation(worker_id=alloc.worker_id, project_id=project_id)
    db.add(db_alloc)
    db.commit()
    return {"message": "Worker allocated to project"}

@app.get("/projects/{project_id}/workers/")
def get_allocated_workers(project_id: int, db: Session = Depends(get_db)):
    allocations = db.query(models.WorkerAllocation).filter(models.WorkerAllocation.project_id == project_id).all()
    return [alloc.worker for alloc in allocations]

# NAYA: Get all worker allocations (for idle logic)
@app.get("/worker_allocations/")
def get_all_worker_allocations(db: Session = Depends(get_db)):
    allocs = db.query(models.WorkerAllocation).all()
    return [{"worker_id": a.worker_id, "project_id": a.project_id} for a in allocs]

@app.post("/projects/{project_id}/attendance/")
def mark_attendance(project_id: int, attendance: schemas.AttendanceCreate, db: Session = Depends(get_db)):
    db_att = models.Attendance(worker_id=attendance.worker_id, project_id=project_id, date=attendance.date, status=attendance.status)
    db.add(db_att)
    db.commit()
    return {"message": "Attendance marked successfully"}

@app.get("/projects/{project_id}/attendance/")
def get_attendance(project_id: int, db: Session = Depends(get_db)):
    return db.query(models.Attendance).filter(models.Attendance.project_id == project_id).all()

# NAYA: Get ALL attendance (for Admin dashboard logic)
@app.get("/attendance/")
def get_all_attendance(db: Session = Depends(get_db)):
    return db.query(models.Attendance).all()

@app.post("/payments/")
def record_payment(payment: schemas.PaymentCreate, db: Session = Depends(get_db)):
    db_pay = models.PaymentRecord(**payment.model_dump())
    db.add(db_pay)
    db.commit()
    return {"message": "Payment recorded", "reference": payment.reference}

@app.get("/payments/")
def get_payments(db: Session = Depends(get_db)):
    return db.query(models.PaymentRecord).all()