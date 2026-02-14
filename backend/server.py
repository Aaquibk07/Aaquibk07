from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, UploadFile, File
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
import base64

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.environ.get("SECRET_KEY", "your-secret-key-change-this-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30 * 24 * 60  # 30 days

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI(title="HRMS API")
api_router = APIRouter(prefix="/api")

# ==================== MODELS ====================

# Auth Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "employee"  # admin, hr_manager, dept_manager, employee

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: Dict[str, Any]

class User(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Employee Models
class EmployeeCreate(BaseModel):
    user_id: str
    employee_id: str
    department: str
    designation: str
    joining_date: str
    phone: str
    address: str
    emergency_contact: str
    date_of_birth: str
    gender: str
    blood_group: Optional[str] = ""
    manager_id: Optional[str] = None
    profile_image: Optional[str] = None  # base64

class EmployeeUpdate(BaseModel):
    department: Optional[str] = None
    designation: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    profile_image: Optional[str] = None

class Employee(BaseModel):
    id: str
    user_id: str
    employee_id: str
    full_name: str
    email: str
    department: str
    designation: str
    joining_date: str
    phone: str
    address: str
    emergency_contact: str
    date_of_birth: str
    gender: str
    blood_group: str
    manager_id: Optional[str] = None
    profile_image: Optional[str] = None
    status: str = "active"
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Attendance Models
class AttendanceCheckIn(BaseModel):
    employee_id: str
    location: Optional[Dict[str, float]] = None  # {"latitude": 0.0, "longitude": 0.0}
    notes: Optional[str] = ""

class AttendanceCheckOut(BaseModel):
    attendance_id: str
    location: Optional[Dict[str, float]] = None
    notes: Optional[str] = ""

class Attendance(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    date: str
    check_in: datetime
    check_out: Optional[datetime] = None
    check_in_location: Optional[Dict[str, float]] = None
    check_out_location: Optional[Dict[str, float]] = None
    total_hours: Optional[float] = 0.0
    status: str = "present"  # present, late, half_day, absent
    notes: str = ""

# Leave Models
class LeaveCreate(BaseModel):
    employee_id: str
    leave_type: str  # sick, casual, earned, unpaid
    start_date: str
    end_date: str
    days: int
    reason: str

class LeaveUpdate(BaseModel):
    status: str  # pending, approved, rejected
    approved_by: str
    approval_notes: Optional[str] = ""

class Leave(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    leave_type: str
    start_date: str
    end_date: str
    days: int
    reason: str
    status: str = "pending"
    approved_by: Optional[str] = None
    approval_notes: Optional[str] = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Leave Balance Model
class LeaveBalance(BaseModel):
    employee_id: str
    sick_leave: int = 12
    casual_leave: int = 12
    earned_leave: int = 15
    year: int

# Payroll Models
class SalaryStructure(BaseModel):
    employee_id: str
    basic_salary: float
    hra: float
    special_allowance: float
    transport_allowance: float
    medical_allowance: float
    other_allowances: float = 0.0
    pf_deduction: float
    professional_tax: float
    income_tax: float
    other_deductions: float = 0.0

class PayrollCreate(BaseModel):
    employee_id: str
    month: str  # YYYY-MM
    salary_structure: SalaryStructure
    bonus: float = 0.0
    reimbursements: float = 0.0
    overtime_pay: float = 0.0
    total_deductions: float = 0.0
    net_salary: float

class Payroll(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    month: str
    salary_structure: SalaryStructure
    bonus: float
    reimbursements: float
    overtime_pay: float
    gross_salary: float
    total_deductions: float
    net_salary: float
    status: str = "generated"  # generated, paid
    paid_date: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Performance Models
class PerformanceReviewCreate(BaseModel):
    employee_id: str
    review_period: str  # Q1-2025, H1-2025, etc.
    goals: List[Dict[str, Any]]
    self_assessment: Optional[str] = ""
    manager_feedback: Optional[str] = ""
    rating: Optional[float] = 0.0  # 1-5
    reviewer_id: Optional[str] = None

class PerformanceReview(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    review_period: str
    goals: List[Dict[str, Any]]
    self_assessment: str
    manager_feedback: str
    rating: float
    reviewer_id: Optional[str] = None
    status: str = "draft"  # draft, submitted, completed
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Document Models
class DocumentCreate(BaseModel):
    employee_id: str
    document_type: str  # aadhar, pan, passport, offer_letter, etc.
    document_name: str
    document_data: str  # base64
    expiry_date: Optional[str] = None

class Document(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    document_type: str
    document_name: str
    document_data: str
    expiry_date: Optional[str] = None
    uploaded_at: datetime = Field(default_factory=datetime.utcnow)

# Department Models
class DepartmentCreate(BaseModel):
    name: str
    description: str
    head_id: Optional[str] = None

class Department(BaseModel):
    id: str
    name: str
    description: str
    head_id: Optional[str] = None
    employee_count: int = 0
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Announcement Models
class AnnouncementCreate(BaseModel):
    title: str
    content: str
    priority: str = "normal"  # low, normal, high
    target_audience: str = "all"  # all, department, specific

class Announcement(BaseModel):
    id: str
    title: str
    content: str
    priority: str
    target_audience: str
    created_by: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

# Reimbursement Models
class ReimbursementCreate(BaseModel):
    employee_id: str
    category: str  # travel, medical, food, etc.
    amount: float
    description: str
    receipt_image: Optional[str] = None  # base64
    date: str

class Reimbursement(BaseModel):
    id: str
    employee_id: str
    employee_name: str
    category: str
    amount: float
    description: str
    receipt_image: Optional[str] = None
    date: str
    status: str = "pending"  # pending, approved, rejected, paid
    approved_by: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

# ==================== HELPER FUNCTIONS ====================

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user = await db.users.find_one({"email": email})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return {
            "id": str(user["_id"]),
            "email": user["email"],
            "full_name": user["full_name"],
            "role": user["role"]
        }
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

def generate_id():
    from bson import ObjectId
    return str(ObjectId())

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserRegister):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    hashed_password = get_password_hash(user_data.password)
    
    # Create user
    user_id = generate_id()
    user = {
        "_id": user_id,
        "email": user_data.email,
        "password": hashed_password,
        "full_name": user_data.full_name,
        "role": user_data.role,
        "created_at": datetime.utcnow()
    }
    
    await db.users.insert_one(user)
    
    # Create access token
    access_token = create_access_token(data={"sub": user_data.email})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "email": user_data.email,
            "full_name": user_data.full_name,
            "role": user_data.role
        }
    }

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Create access token
    access_token = create_access_token(data={"sub": user["email"]})
    
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "full_name": user["full_name"],
            "role": user["role"]
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

# ==================== EMPLOYEE ROUTES ====================

@api_router.post("/employees", response_model=Employee)
async def create_employee(employee_data: EmployeeCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Get user details
    user = await db.users.find_one({"_id": employee_data.user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    employee_id = generate_id()
    employee = {
        "_id": employee_id,
        "user_id": employee_data.user_id,
        "employee_id": employee_data.employee_id,
        "full_name": user["full_name"],
        "email": user["email"],
        "department": employee_data.department,
        "designation": employee_data.designation,
        "joining_date": employee_data.joining_date,
        "phone": employee_data.phone,
        "address": employee_data.address,
        "emergency_contact": employee_data.emergency_contact,
        "date_of_birth": employee_data.date_of_birth,
        "gender": employee_data.gender,
        "blood_group": employee_data.blood_group,
        "manager_id": employee_data.manager_id,
        "profile_image": employee_data.profile_image,
        "status": "active",
        "created_at": datetime.utcnow()
    }
    
    await db.employees.insert_one(employee)
    
    # Initialize leave balance
    current_year = datetime.utcnow().year
    leave_balance = {
        "_id": generate_id(),
        "employee_id": employee_id,
        "sick_leave": 12,
        "casual_leave": 12,
        "earned_leave": 15,
        "year": current_year
    }
    await db.leave_balances.insert_one(leave_balance)
    
    employee["id"] = employee_id
    return employee

@api_router.get("/employees")
async def get_employees(current_user: dict = Depends(get_current_user)):
    employees = await db.employees.find({"status": "active"}).to_list(1000)
    result = []
    for emp in employees:
        emp["id"] = str(emp["_id"])
        result.append(emp)
    return result

@api_router.get("/employees/{employee_id}")
async def get_employee(employee_id: str, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"_id": employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    employee["id"] = str(employee["_id"])
    return employee

@api_router.put("/employees/{employee_id}")
async def update_employee(employee_id: str, update_data: EmployeeUpdate, current_user: dict = Depends(get_current_user)):
    update_dict = {k: v for k, v in update_data.dict().items() if v is not None}
    if not update_dict:
        raise HTTPException(status_code=400, detail="No data to update")
    
    result = await db.employees.update_one({"_id": employee_id}, {"$set": update_dict})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    return {"message": "Employee updated successfully"}

# ==================== ATTENDANCE ROUTES ====================

@api_router.post("/attendance/checkin")
async def check_in(data: AttendanceCheckIn, current_user: dict = Depends(get_current_user)):
    # Check if already checked in today
    today = datetime.utcnow().strftime("%Y-%m-%d")
    existing = await db.attendance.find_one({
        "employee_id": data.employee_id,
        "date": today
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Already checked in today")
    
    employee = await db.employees.find_one({"_id": data.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    check_in_time = datetime.utcnow()
    attendance_id = generate_id()
    
    # Determine status based on check-in time
    hour = check_in_time.hour
    status = "present" if hour < 10 else "late"
    
    attendance = {
        "_id": attendance_id,
        "employee_id": data.employee_id,
        "employee_name": employee["full_name"],
        "date": today,
        "check_in": check_in_time,
        "check_out": None,
        "check_in_location": data.location,
        "check_out_location": None,
        "total_hours": 0.0,
        "status": status,
        "notes": data.notes
    }
    
    await db.attendance.insert_one(attendance)
    attendance["id"] = attendance_id
    return attendance

@api_router.post("/attendance/checkout")
async def check_out(data: AttendanceCheckOut, current_user: dict = Depends(get_current_user)):
    attendance = await db.attendance.find_one({"_id": data.attendance_id})
    if not attendance:
        raise HTTPException(status_code=404, detail="Attendance record not found")
    
    if attendance["check_out"]:
        raise HTTPException(status_code=400, detail="Already checked out")
    
    check_out_time = datetime.utcnow()
    total_hours = (check_out_time - attendance["check_in"]).total_seconds() / 3600
    
    update_data = {
        "check_out": check_out_time,
        "check_out_location": data.location,
        "total_hours": round(total_hours, 2),
        "notes": attendance["notes"] + (" | " + data.notes if data.notes else "")
    }
    
    # Update status based on total hours
    if total_hours < 4:
        update_data["status"] = "half_day"
    
    await db.attendance.update_one({"_id": data.attendance_id}, {"$set": update_data})
    
    return {"message": "Checked out successfully", "total_hours": update_data["total_hours"]}

@api_router.get("/attendance/employee/{employee_id}")
async def get_employee_attendance(employee_id: str, month: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    query = {"employee_id": employee_id}
    if month:
        query["date"] = {"$regex": f"^{month}"}
    
    attendance_records = await db.attendance.find(query).sort("date", -1).to_list(1000)
    result = []
    for record in attendance_records:
        record["id"] = str(record["_id"])
        # Convert datetime to ISO string for frontend
        if isinstance(record.get("check_in"), datetime):
            record["check_in"] = record["check_in"].isoformat()
        if isinstance(record.get("check_out"), datetime):
            record["check_out"] = record["check_out"].isoformat()
        result.append(record)
    return result

@api_router.get("/attendance/today")
async def get_today_attendance(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager", "dept_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    today = datetime.utcnow().strftime("%Y-%m-%d")
    attendance_records = await db.attendance.find({"date": today}).to_list(1000)
    
    result = []
    for record in attendance_records:
        record["id"] = str(record["_id"])
        if isinstance(record.get("check_in"), datetime):
            record["check_in"] = record["check_in"].isoformat()
        if isinstance(record.get("check_out"), datetime):
            record["check_out"] = record["check_out"].isoformat()
        result.append(record)
    return result

# ==================== LEAVE ROUTES ====================

@api_router.post("/leaves")
async def create_leave_request(leave_data: LeaveCreate, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"_id": leave_data.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    # Check leave balance
    current_year = datetime.utcnow().year
    leave_balance = await db.leave_balances.find_one({
        "employee_id": leave_data.employee_id,
        "year": current_year
    })
    
    if not leave_balance:
        raise HTTPException(status_code=400, detail="Leave balance not found")
    
    leave_type_map = {
        "sick": "sick_leave",
        "casual": "casual_leave",
        "earned": "earned_leave"
    }
    
    if leave_data.leave_type in leave_type_map:
        balance_field = leave_type_map[leave_data.leave_type]
        if leave_balance[balance_field] < leave_data.days:
            raise HTTPException(status_code=400, detail=f"Insufficient {leave_data.leave_type} leave balance")
    
    leave_id = generate_id()
    leave = {
        "_id": leave_id,
        "employee_id": leave_data.employee_id,
        "employee_name": employee["full_name"],
        "leave_type": leave_data.leave_type,
        "start_date": leave_data.start_date,
        "end_date": leave_data.end_date,
        "days": leave_data.days,
        "reason": leave_data.reason,
        "status": "pending",
        "approved_by": None,
        "approval_notes": "",
        "created_at": datetime.utcnow()
    }
    
    await db.leaves.insert_one(leave)
    leave["id"] = leave_id
    return leave

@api_router.put("/leaves/{leave_id}")
async def update_leave_status(leave_id: str, update_data: LeaveUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager", "dept_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized to approve/reject leaves")
    
    leave = await db.leaves.find_one({"_id": leave_id})
    if not leave:
        raise HTTPException(status_code=404, detail="Leave request not found")
    
    # Update leave balance if approved
    if update_data.status == "approved":
        current_year = datetime.utcnow().year
        leave_type_map = {
            "sick": "sick_leave",
            "casual": "casual_leave",
            "earned": "earned_leave"
        }
        
        if leave["leave_type"] in leave_type_map:
            balance_field = leave_type_map[leave["leave_type"]]
            await db.leave_balances.update_one(
                {"employee_id": leave["employee_id"], "year": current_year},
                {"$inc": {balance_field: -leave["days"]}}
            )
    
    await db.leaves.update_one(
        {"_id": leave_id},
        {"$set": {
            "status": update_data.status,
            "approved_by": update_data.approved_by,
            "approval_notes": update_data.approval_notes
        }}
    )
    
    return {"message": f"Leave {update_data.status} successfully"}

@api_router.get("/leaves/employee/{employee_id}")
async def get_employee_leaves(employee_id: str, current_user: dict = Depends(get_current_user)):
    leaves = await db.leaves.find({"employee_id": employee_id}).sort("created_at", -1).to_list(1000)
    result = []
    for leave in leaves:
        leave["id"] = str(leave["_id"])
        if isinstance(leave.get("created_at"), datetime):
            leave["created_at"] = leave["created_at"].isoformat()
        result.append(leave)
    return result

@api_router.get("/leaves/pending")
async def get_pending_leaves(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager", "dept_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    leaves = await db.leaves.find({"status": "pending"}).sort("created_at", -1).to_list(1000)
    result = []
    for leave in leaves:
        leave["id"] = str(leave["_id"])
        if isinstance(leave.get("created_at"), datetime):
            leave["created_at"] = leave["created_at"].isoformat()
        result.append(leave)
    return result

@api_router.get("/leaves/balance/{employee_id}")
async def get_leave_balance(employee_id: str, current_user: dict = Depends(get_current_user)):
    current_year = datetime.utcnow().year
    balance = await db.leave_balances.find_one({
        "employee_id": employee_id,
        "year": current_year
    })
    
    if not balance:
        return {
            "sick_leave": 12,
            "casual_leave": 12,
            "earned_leave": 15,
            "year": current_year
        }
    
    return balance

# ==================== PAYROLL ROUTES ====================

@api_router.post("/payroll")
async def create_payroll(payroll_data: PayrollCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    employee = await db.employees.find_one({"_id": payroll_data.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    # Calculate gross salary
    salary_struct = payroll_data.salary_structure
    gross_salary = (
        salary_struct.basic_salary +
        salary_struct.hra +
        salary_struct.special_allowance +
        salary_struct.transport_allowance +
        salary_struct.medical_allowance +
        salary_struct.other_allowances +
        payroll_data.bonus +
        payroll_data.reimbursements +
        payroll_data.overtime_pay
    )
    
    total_deductions = (
        salary_struct.pf_deduction +
        salary_struct.professional_tax +
        salary_struct.income_tax +
        salary_struct.other_deductions
    )
    
    net_salary = gross_salary - total_deductions
    
    payroll_id = generate_id()
    payroll = {
        "_id": payroll_id,
        "employee_id": payroll_data.employee_id,
        "employee_name": employee["full_name"],
        "month": payroll_data.month,
        "salary_structure": salary_struct.dict(),
        "bonus": payroll_data.bonus,
        "reimbursements": payroll_data.reimbursements,
        "overtime_pay": payroll_data.overtime_pay,
        "gross_salary": gross_salary,
        "total_deductions": total_deductions,
        "net_salary": net_salary,
        "status": "generated",
        "paid_date": None,
        "created_at": datetime.utcnow()
    }
    
    await db.payroll.insert_one(payroll)
    payroll["id"] = payroll_id
    return payroll

@api_router.get("/payroll/employee/{employee_id}")
async def get_employee_payroll(employee_id: str, current_user: dict = Depends(get_current_user)):
    payrolls = await db.payroll.find({"employee_id": employee_id}).sort("month", -1).to_list(1000)
    result = []
    for payroll in payrolls:
        payroll["id"] = str(payroll["_id"])
        if isinstance(payroll.get("created_at"), datetime):
            payroll["created_at"] = payroll["created_at"].isoformat()
        result.append(payroll)
    return result

@api_router.put("/payroll/{payroll_id}/mark-paid")
async def mark_payroll_paid(payroll_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.payroll.update_one(
        {"_id": payroll_id},
        {"$set": {"status": "paid", "paid_date": datetime.utcnow().strftime("%Y-%m-%d")}}
    )
    
    return {"message": "Payroll marked as paid"}

# ==================== PERFORMANCE ROUTES ====================

@api_router.post("/performance")
async def create_performance_review(review_data: PerformanceReviewCreate, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"_id": review_data.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    review_id = generate_id()
    review = {
        "_id": review_id,
        "employee_id": review_data.employee_id,
        "employee_name": employee["full_name"],
        "review_period": review_data.review_period,
        "goals": review_data.goals,
        "self_assessment": review_data.self_assessment,
        "manager_feedback": review_data.manager_feedback,
        "rating": review_data.rating,
        "reviewer_id": review_data.reviewer_id,
        "status": "draft",
        "created_at": datetime.utcnow()
    }
    
    await db.performance_reviews.insert_one(review)
    review["id"] = review_id
    return review

@api_router.get("/performance/employee/{employee_id}")
async def get_employee_reviews(employee_id: str, current_user: dict = Depends(get_current_user)):
    reviews = await db.performance_reviews.find({"employee_id": employee_id}).sort("created_at", -1).to_list(1000)
    result = []
    for review in reviews:
        review["id"] = str(review["_id"])
        if isinstance(review.get("created_at"), datetime):
            review["created_at"] = review["created_at"].isoformat()
        result.append(review)
    return result

@api_router.put("/performance/{review_id}")
async def update_performance_review(review_id: str, update_data: dict, current_user: dict = Depends(get_current_user)):
    await db.performance_reviews.update_one({"_id": review_id}, {"$set": update_data})
    return {"message": "Performance review updated"}

# ==================== DOCUMENT ROUTES ====================

@api_router.post("/documents")
async def upload_document(doc_data: DocumentCreate, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"_id": doc_data.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    doc_id = generate_id()
    document = {
        "_id": doc_id,
        "employee_id": doc_data.employee_id,
        "employee_name": employee["full_name"],
        "document_type": doc_data.document_type,
        "document_name": doc_data.document_name,
        "document_data": doc_data.document_data,
        "expiry_date": doc_data.expiry_date,
        "uploaded_at": datetime.utcnow()
    }
    
    await db.documents.insert_one(document)
    document["id"] = doc_id
    return document

@api_router.get("/documents/employee/{employee_id}")
async def get_employee_documents(employee_id: str, current_user: dict = Depends(get_current_user)):
    documents = await db.documents.find({"employee_id": employee_id}).sort("uploaded_at", -1).to_list(1000)
    result = []
    for doc in documents:
        doc["id"] = str(doc["_id"])
        if isinstance(doc.get("uploaded_at"), datetime):
            doc["uploaded_at"] = doc["uploaded_at"].isoformat()
        result.append(doc)
    return result

# ==================== REIMBURSEMENT ROUTES ====================

@api_router.post("/reimbursements")
async def create_reimbursement(reimb_data: ReimbursementCreate, current_user: dict = Depends(get_current_user)):
    employee = await db.employees.find_one({"_id": reimb_data.employee_id})
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    reimb_id = generate_id()
    reimbursement = {
        "_id": reimb_id,
        "employee_id": reimb_data.employee_id,
        "employee_name": employee["full_name"],
        "category": reimb_data.category,
        "amount": reimb_data.amount,
        "description": reimb_data.description,
        "receipt_image": reimb_data.receipt_image,
        "date": reimb_data.date,
        "status": "pending",
        "approved_by": None,
        "created_at": datetime.utcnow()
    }
    
    await db.reimbursements.insert_one(reimbursement)
    reimbursement["id"] = reimb_id
    return reimbursement

@api_router.get("/reimbursements/employee/{employee_id}")
async def get_employee_reimbursements(employee_id: str, current_user: dict = Depends(get_current_user)):
    reimbursements = await db.reimbursements.find({"employee_id": employee_id}).sort("created_at", -1).to_list(1000)
    result = []
    for reimb in reimbursements:
        reimb["id"] = str(reimb["_id"])
        if isinstance(reimb.get("created_at"), datetime):
            reimb["created_at"] = reimb["created_at"].isoformat()
        result.append(reimb)
    return result

@api_router.put("/reimbursements/{reimb_id}")
async def update_reimbursement_status(reimb_id: str, status: str, approved_by: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager", "dept_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    await db.reimbursements.update_one(
        {"_id": reimb_id},
        {"$set": {"status": status, "approved_by": approved_by}}
    )
    
    return {"message": f"Reimbursement {status}"}

# ==================== DEPARTMENT ROUTES ====================

@api_router.post("/departments")
async def create_department(dept_data: DepartmentCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    dept_id = generate_id()
    department = {
        "_id": dept_id,
        "name": dept_data.name,
        "description": dept_data.description,
        "head_id": dept_data.head_id,
        "employee_count": 0,
        "created_at": datetime.utcnow()
    }
    
    await db.departments.insert_one(department)
    department["id"] = dept_id
    return department

@api_router.get("/departments")
async def get_departments(current_user: dict = Depends(get_current_user)):
    departments = await db.departments.find().to_list(1000)
    
    # Update employee counts
    for dept in departments:
        count = await db.employees.count_documents({"department": dept["name"], "status": "active"})
        dept["employee_count"] = count
        dept["id"] = str(dept["_id"])
    
    return departments

# ==================== ANNOUNCEMENT ROUTES ====================

@api_router.post("/announcements")
async def create_announcement(announcement_data: AnnouncementCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    announcement_id = generate_id()
    announcement = {
        "_id": announcement_id,
        "title": announcement_data.title,
        "content": announcement_data.content,
        "priority": announcement_data.priority,
        "target_audience": announcement_data.target_audience,
        "created_by": current_user["full_name"],
        "created_at": datetime.utcnow()
    }
    
    await db.announcements.insert_one(announcement)
    announcement["id"] = announcement_id
    return announcement

@api_router.get("/announcements")
async def get_announcements(current_user: dict = Depends(get_current_user)):
    announcements = await db.announcements.find().sort("created_at", -1).limit(20).to_list(20)
    result = []
    for announcement in announcements:
        announcement["id"] = str(announcement["_id"])
        if isinstance(announcement.get("created_at"), datetime):
            announcement["created_at"] = announcement["created_at"].isoformat()
        result.append(announcement)
    return result

# ==================== DASHBOARD ROUTES ====================

@api_router.get("/dashboard/employee/{employee_id}")
async def get_employee_dashboard(employee_id: str, current_user: dict = Depends(get_current_user)):
    # Get attendance summary for current month
    current_month = datetime.utcnow().strftime("%Y-%m")
    attendance_records = await db.attendance.find({
        "employee_id": employee_id,
        "date": {"$regex": f"^{current_month}"}
    }).to_list(1000)
    
    # Get leave balance
    current_year = datetime.utcnow().year
    leave_balance = await db.leave_balances.find_one({
        "employee_id": employee_id,
        "year": current_year
    })
    
    # Get recent payslips
    recent_payslips = await db.payroll.find({
        "employee_id": employee_id
    }).sort("month", -1).limit(3).to_list(3)
    
    # Get pending leave requests
    pending_leaves = await db.leaves.find({
        "employee_id": employee_id,
        "status": "pending"
    }).to_list(10)
    
    # Get recent announcements
    announcements = await db.announcements.find().sort("created_at", -1).limit(5).to_list(5)
    
    return {
        "attendance": {
            "total_days": len(attendance_records),
            "present": len([a for a in attendance_records if a["status"] in ["present", "late"]]),
            "late": len([a for a in attendance_records if a["status"] == "late"]),
            "absent": len([a for a in attendance_records if a["status"] == "absent"]),
            "half_day": len([a for a in attendance_records if a["status"] == "half_day"])
        },
        "leave_balance": leave_balance if leave_balance else {
            "sick_leave": 12,
            "casual_leave": 12,
            "earned_leave": 15
        },
        "recent_payslips": [
            {**p, "id": str(p["_id"]), "created_at": p["created_at"].isoformat() if isinstance(p.get("created_at"), datetime) else None}
            for p in recent_payslips
        ],
        "pending_leaves": len(pending_leaves),
        "announcements": [
            {**a, "id": str(a["_id"]), "created_at": a["created_at"].isoformat() if isinstance(a.get("created_at"), datetime) else None}
            for a in announcements
        ]
    }

@api_router.get("/dashboard/admin")
async def get_admin_dashboard(current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["admin", "hr_manager"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Total employees
    total_employees = await db.employees.count_documents({"status": "active"})
    
    # Today's attendance
    today = datetime.utcnow().strftime("%Y-%m-%d")
    today_attendance = await db.attendance.count_documents({"date": today})
    
    # Pending leave approvals
    pending_leaves = await db.leaves.count_documents({"status": "pending"})
    
    # Pending reimbursements
    pending_reimbursements = await db.reimbursements.count_documents({"status": "pending"})
    
    # Department-wise employee count
    departments = await db.departments.find().to_list(1000)
    dept_stats = []
    for dept in departments:
        count = await db.employees.count_documents({"department": dept["name"], "status": "active"})
        dept_stats.append({"name": dept["name"], "count": count})
    
    # Monthly attendance trend (last 6 months)
    attendance_trend = []
    for i in range(5, -1, -1):
        month_date = datetime.utcnow() - timedelta(days=30 * i)
        month_str = month_date.strftime("%Y-%m")
        count = await db.attendance.count_documents({"date": {"$regex": f"^{month_str}"}})
        attendance_trend.append({"month": month_str, "count": count})
    
    return {
        "total_employees": total_employees,
        "today_attendance": today_attendance,
        "pending_leaves": pending_leaves,
        "pending_reimbursements": pending_reimbursements,
        "department_stats": dept_stats,
        "attendance_trend": attendance_trend,
        "attendance_percentage": round((today_attendance / total_employees * 100) if total_employees > 0 else 0, 1)
    }

# Include router in app
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
