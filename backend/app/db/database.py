from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

# Engine is the core connection to PostgreSQL
engine = create_engine(settings.DATABASE_URL)

# SessionLocal creates a fresh database session for each API request
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base is the parent class all our database table models will inherit from
Base = declarative_base()


# Dependency Injection: gives each API route a DB session and closes it safely afterward
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()