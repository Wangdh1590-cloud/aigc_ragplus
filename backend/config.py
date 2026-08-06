import os
from pathlib import Path
from dotenv import load_dotenv

# 加载 .env
load_dotenv(override=True)

# 基础路径
BASE_DIR = Path(__file__).resolve().parent  # backend/
PROJECT_ROOT = BASE_DIR.parent  # 文搜图项目源码/
DATA_DIR = BASE_DIR / "data"  # backend/data (图片实际存放位置)
UPLOAD_DIR = DATA_DIR / "uploads"
MODEL_CACHE_DIR = DATA_DIR / "models"
CAPTION_CACHE_DIR = DATA_DIR / "caption_cache"

# 创建必要目录
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MODEL_CACHE_DIR.mkdir(parents=True, exist_ok=True)
CAPTION_CACHE_DIR.mkdir(parents=True, exist_ok=True)

# 图片库路径 (指向课程资料中的测试图片目录，或者自定义目录)
# 默认指向项目内 data/images，也可以通过环境变量覆盖
DEFAULT_IMAGE_DIR = Path(os.getenv("IMAGE_DIR", str(DATA_DIR / "images")))
if not DEFAULT_IMAGE_DIR.exists():
    DEFAULT_IMAGE_DIR.mkdir(parents=True, exist_ok=True)

# OpenAI / ModelScope
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
MILVUS_URI = os.getenv("MILVUS_URI", "http://localhost:19530")

# Model IDs
EMBEDDING_MODEL_MS = "qwen/Qwen3-VL-Embedding-2B"
RERANKER_MODEL_MS = "qwen/Qwen3-VL-Reranker-2B"

# Server
HOST = "0.0.0.0"
PORT = 3001
ALLOWED_ORIGINS = ["*"]
