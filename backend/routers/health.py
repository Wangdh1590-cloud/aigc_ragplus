"""
简化的健康检查路由 - 用于快速测试前后端连接
"""
from fastapi import APIRouter

router = APIRouter(prefix="/api", tags=["Health"])

@router.get("/health")
def health_check():
    return {"status": "ok", "service": "multimodal-rag-backend"}

@router.get("/ping")
def ping():
    return {"message": "pong"}
