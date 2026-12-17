from fastapi import FastAPI

app = FastAPI(
    title="SAKSHAM API",
    description="AI-Powered Universal Assistive Web Application Backend",
    version="1.0.0",
)


@app.get("/")
def root():
    return {"message": "Welcome to SAKSHAM — Together Towards Independence"}


@app.get("/api/v1/health")
def health_check():
    return {"status": "ok", "service": "saksham-backend"}