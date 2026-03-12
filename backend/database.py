from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# Abhi testing ke liye hum SQLite use kar rahe hain taaki setup fast ho. 
# Jab production ya final testing karni hogi, tab hum isko PostgreSQL URL se replace kar denge.
# Postgres URL example: "postgresql://username:password@localhost/construction_db"

SQLALCHEMY_DATABASE_URL = "sqlite:///./construction.db"

# SQLite ke liye specific arguments chahiye hote hain, Postgres mein check_same_thread ki zarurat nahi hoti
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

# Dependency database session get karne ke liye
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()