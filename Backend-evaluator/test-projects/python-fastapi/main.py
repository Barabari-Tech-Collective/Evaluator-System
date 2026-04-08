from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional

app = FastAPI(title="Sample Python Evaluator App")

class Student(BaseModel):
    name: str
    age: int
    course: str

students_db = {}

@app.get("/")
def read_root():
    return {"message": "Welcome to the Python Backend Evaluator Test App!", "status": "online"}

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "1.0.0"}

@app.post("/students/", response_model=Student)
def create_student(student: Student):
    if student.name in students_db:
        raise HTTPException(status_code=400, detail="Student already exists")
    students_db[student.name] = student
    return student

@app.get("/students/", response_model=List[Student])
def get_students():
    return list(students_db.values())

@app.get("/students/{name}", response_model=Student)
def get_student(name: str):
    if name not in students_db:
        raise HTTPException(status_code=404, detail="Student not found")
    return students_db[name]

@app.post("/login")
def login(data: dict):
    # Mock login for testing auth criteria
    if not data.get("username") or not data.get("password"):
        raise HTTPException(status_code=422, detail="Missing credentials")
    return {"access_token": "mock-token", "token_type": "bearer"}
