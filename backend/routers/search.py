import time
import os
from fastapi import APIRouter, HTTPException
from pathlib import Path
from pydantic import BaseModel

from backend.schemas import SearchRequest, SearchResponse, SearchResult
from backend.core.utils import save_base64_image
from backend.config import UPLOAD_DIR, DATA_DIR

router = APIRouter(prefix="/api/search", tags=["Multimodal Search"])

# Mock 模式开关（用于快速测试前后端联动，无需加载模型）
# 默认关闭 Mock 模式，启用真实检索
USE_MOCK_DATA = os.environ.get("USE_MOCK_DATA", "false").lower() == "true"

# Mock 数据 - 使用实际存在的图片文件
MOCK_RESULTS = [
    {
        "id": "1",
        "imageUrl": "/static/images/20251216110324_89_50.png",
        "title": "架构图示例1",
        "score": 95.5,
        "relevanceScore": 0.955,
        "metadata": {"file_name": "20251216110324_89_50.png", "file_path": "/data/images/20251216110324_89_50.png"},
        "dimensions": "800x600",
        "format": "PNG",
        "tags": ["Architecture", "Floor Plan", "Modern"]
    },
    {
        "id": "2", 
        "imageUrl": "/static/images/20251216110347_90_50.png",
        "title": "系统流程图",
        "score": 88.2,
        "relevanceScore": 0.882,
        "metadata": {"file_name": "20251216110347_90_50.png", "file_path": "/data/images/20251216110347_90_50.png"},
        "dimensions": "1024x768",
        "format": "PNG",
        "tags": ["System Design", "Flowchart"]
    },
    {
        "id": "3",
        "imageUrl": "/static/images/20251216110427_91_50.png", 
        "title": "数据流向图",
        "score": 75.3,
        "relevanceScore": 0.753,
        "metadata": {"file_name": "20251216110427_91_50.png", "file_path": "/data/images/20251216110427_91_50.png"},
        "dimensions": "1200x900",
        "format": "JPG",
        "tags": ["Data Flow", "Diagram"]
    },
    {
        "id": "4",
        "imageUrl": "/static/images/20251216110526_92_50.png", 
        "title": "技术架构图",
        "score": 68.7,
        "relevanceScore": 0.687,
        "metadata": {"file_name": "20251216110526_92_50.png", "file_path": "/data/images/20251216110526_92_50.png"},
        "dimensions": "1920x1080",
        "format": "PNG",
        "tags": ["Tech Stack", "Architecture"]
    },
    {
        "id": "5",
        "imageUrl": "/static/images/Image_7k9my37k9my37k9m.png", 
        "title": "系统设计图",
        "score": 62.4,
        "relevanceScore": 0.624,
        "metadata": {"file_name": "Image_7k9my37k9my37k9m.png", "file_path": "/data/images/Image_7k9my37k9my37k9m.png"},
        "dimensions": "800x600",
        "format": "JPG",
        "tags": ["Design", "System"]
    },
    {
        "id": "6",
        "imageUrl": "/static/images/Image_aw9my8aw9my8aw9m.png", 
        "title": "模块架构图",
        "score": 55.1,
        "relevanceScore": 0.551,
        "metadata": {"file_name": "Image_aw9my8aw9my8aw9m.png", "file_path": "/data/images/Image_aw9my8aw9my8aw9m.png"},
        "dimensions": "1024x768",
        "format": "PNG",
        "tags": ["Module", "Architecture"]
    },
]

@router.post("", response_model=SearchResponse)
async def search(request: SearchRequest):
    start_time = time.time()
    
    # Mock 模式：直接返回假数据用于测试前后端联动
    if USE_MOCK_DATA:
        print(f"🧪 [MOCK MODE] 收到检索请求: mode={request.searchMode}, query={request.textQuery}")
        # 模拟处理延迟
        import asyncio
        await asyncio.sleep(0.5)
        
        duration = time.time() - start_time
        results = [SearchResult(**res) for res in MOCK_RESULTS[:request.rerankTopK]]
        
        return SearchResponse(
            results=results,
            processSteps=[],
            totalTime=round(duration, 3)
        )
    
    # 真实模式：使用 Qwen3-VL 引擎
    try:
        from ..core.retrieval import retrieval_engine
        from ..config import DEFAULT_IMAGE_DIR
        
        if not retrieval_engine.initialized:
            retrieval_engine.initialize(image_dir=DEFAULT_IMAGE_DIR)
        
        image_path = None
        if request.uploadedImage:
            image_path = save_base64_image(request.uploadedImage, UPLOAD_DIR)
            
        raw_results = retrieval_engine.search(
            mode=request.searchMode,
            query=request.textQuery,
            image_path=image_path,
            recall_top_k=request.recallTopK,
            rerank_top_k=request.rerankTopK,
            score_threshold=request.threshold
        )
        
        results = [SearchResult(**res) for res in raw_results]
        duration = time.time() - start_time
        
        return SearchResponse(
            results=results,
            processSteps=[],
            totalTime=round(duration, 3)
        )

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


class AddImageRequest(BaseModel):
    uploadedImage: str  # base64 编码的图片
    caption: str = ""   # 可选的图片描述（用于文搜图）


@router.post("/add")
async def add_image(request: AddImageRequest):
    """上传图片并向量化入库"""
    try:
        from ..core.retrieval import retrieval_engine
        from ..config import DEFAULT_IMAGE_DIR

        if not retrieval_engine.initialized:
            retrieval_engine.initialize(image_dir=DEFAULT_IMAGE_DIR)

        # 保存图片到 images 目录（入库图片与检索库一致）
        image_path = save_base64_image(request.uploadedImage, DATA_DIR / "images")

        result = retrieval_engine.add_image_to_index(image_path, request.caption)
        if not result.get("success"):
            raise HTTPException(status_code=400, detail=result.get("message"))

        return result

    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
