import os
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import Date, MetaData, String, Table, create_engine, inspect, select
from sqlalchemy.engine import URL, make_url
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column

load_dotenv()
BASE_DIR = Path(__file__).resolve().parent
if os.getenv("DATABASE_URL"):
    DATABASE_URL = make_url(os.environ["DATABASE_URL"])
elif os.getenv("DB_HOST"):
    DATABASE_URL = URL.create(
        "mysql+pymysql",
        username=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD"),
        host=os.environ["DB_HOST"],
        port=int(os.getenv("DB_PORT", "4000")),
        database=os.getenv("DB_NAME") or os.getenv("DATABASE"),
    )
else:
    DATABASE_URL = make_url(f"sqlite:///{BASE_DIR / 'employees.db'}")
connect_args = {"check_same_thread": False} if DATABASE_URL.get_backend_name() == "sqlite" else {}
if DATABASE_URL.get_backend_name() == "mysql" and os.getenv("DB_SSL", "true").lower() == "true":
    connect_args["ssl"] = {"ca": os.getenv("DB_SSL_CA") or os.getenv("CA") or "/etc/ssl/certs/ca-certificates.crt"}
engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)


class Base(DeclarativeBase):
    pass


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    job_title: Mapped[str] = mapped_column(String(120), nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="Active")
    joined_date: Mapped[date] = mapped_column(Date, nullable=False)


class EmployeeInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr = Field(max_length=255)
    job_title: str = Field(min_length=1, max_length=120)
    department: str = Field(min_length=1, max_length=100)
    status: Literal["Active", "On leave", "Inactive"] = "Active"
    joined_date: date


class EmployeeOutput(EmployeeInput):
    model_config = ConfigDict(from_attributes=True)
    id: int


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    yield
    engine.dispose()


app = FastAPI(title="Employee Management API", lifespan=lifespan)
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")


@app.get("/", include_in_schema=False)
def index():
    return FileResponse(BASE_DIR / "static" / "index.html")


def get_session():
    with Session(engine) as session:
        yield session


@app.get("/api/employees", response_model=list[EmployeeOutput])
def list_employees(session: Session = Depends(get_session)):
    return session.scalars(select(Employee).order_by(Employee.id.desc())).all()


@app.get("/api/database-employees")
def list_database_employees(session: Session = Depends(get_session)):
    bind = session.get_bind()
    if "EMPLOYEE" not in inspect(bind).get_table_names():
        return []
    table = Table("EMPLOYEE", MetaData(), autoload_with=bind)
    rows = session.execute(select(table.c.EMP_ID, table.c.EMP_NAME, table.c.SALARY)).mappings()
    return [{"id": row["EMP_ID"], "name": row["EMP_NAME"], "salary": row["SALARY"]} for row in rows]


@app.post("/api/employees", response_model=EmployeeOutput, status_code=201)
def create_employee(data: EmployeeInput, session: Session = Depends(get_session)):
    employee = Employee(**data.model_dump())
    session.add(employee)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="An employee with this email already exists.")
    session.refresh(employee)
    return employee


@app.put("/api/employees/{employee_id}", response_model=EmployeeOutput)
def update_employee(employee_id: int, data: EmployeeInput, session: Session = Depends(get_session)):
    employee = session.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found.")
    for key, value in data.model_dump().items():
        setattr(employee, key, value)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="An employee with this email already exists.")
    session.refresh(employee)
    return employee


@app.delete("/api/employees/{employee_id}", status_code=204)
def delete_employee(employee_id: int, session: Session = Depends(get_session)):
    employee = session.get(Employee, employee_id)
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found.")
    session.delete(employee)
    session.commit()
    return Response(status_code=204)