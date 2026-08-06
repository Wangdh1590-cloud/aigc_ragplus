# -*- coding: utf-8 -*-
import os
import sys
import io
import uvicorn
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

# 修复 Windows 控制台编码问题
if sys.platform == 'win32':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

# 添加项目根目录到 sys.path，使得可以在 backend 目录下直接运行
# 这样既支持 python main.py 也支持 python -m backend.main
if __name__ == "__main__":
    current_dir = os.path.dirname(os.path.abspath(__file__))
    parent_dir = os.path.dirname(current_dir)
    if parent_dir not in sys.path:
        sys.path.insert(0, parent_dir)

from backend.config import DATA_DIR, UPLOAD_DIR, HOST, PORT, ALLOWED_ORIGINS
from backend.routers import search, agent, health


# Lifespan event handler (替代弃用的 on_event)
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    print(f"🚀 Server starting on {HOST}:{PORT}")
    print(f"📂 Static files mounted at: {DATA_DIR} -> /static")
    
    # 预热检索引擎和 Agent
    print("⏳ 初始化检索引擎...")
    from .core.retrieval import retrieval_engine
    from .core.agent import agent_manager
    from .config import DEFAULT_IMAGE_DIR
    use_reranker = os.getenv("USE_RERANKER", "true").lower() == "true"
    retrieval_engine.initialize(DEFAULT_IMAGE_DIR, use_reranker=use_reranker)
    agent_manager.initialize()
    print("✅ 检索引擎和Agent就绪")
    
    yield
    
    # Shutdown (如果需要清理资源)
    print("👋 Server shutting down")

# 初始化 App (使用 lifespan)
app = FastAPI(title="Multimodal RAG Agent", version="1.0.0", lifespan=lifespan)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 挂载静态文件 (用于访问图片)
# 注意: URL是 /static/images/xxx.png, 所以 DATA_DIR 需要包含 images 子目录
static_path = str(DATA_DIR)
print(f"📂 Mounting static files from: {static_path}")
if DATA_DIR.exists():
    app.mount("/static", StaticFiles(directory=static_path), name="static")
else:
    print(f"⚠️ Warning: Static directory does not exist: {static_path}")

# 注册路由
app.include_router(health.router)  # 健康检查路由 (优先)
app.include_router(search.router)
app.include_router(agent.router)

@app.get("/")
def root():
    return {"status": "ok", "message": "Multimodal RAG Agent Backend Running"}

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host=HOST, port=PORT, reload=True)
