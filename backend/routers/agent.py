from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse

from backend.core.agent import agent_manager
from backend.core.utils import save_base64_image
from backend.config import UPLOAD_DIR

from backend.schemas import AgentChatRequest

router = APIRouter(prefix="/api/agent", tags=["Agent Chat"])

@router.post("/chat")
async def chat_sse(request: AgentChatRequest):
    """
    SSE Endpoint for Agent Chat (POST to support large image payload)
    """
    
    # 获取参数
    message = request.message
    image_data = request.image
    
    # 处理图片
    image_path = None
    if image_data:
        # 保存临时图片供 Agent 使用
        try:
            path = save_base64_image(image_data, UPLOAD_DIR)
            image_path = str(path)
        except Exception:
            pass

    return StreamingResponse(
        agent_manager.chat_stream(query=message or "你好", image_path=image_path),
        media_type="text/event-stream"
    )
