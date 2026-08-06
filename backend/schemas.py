from pydantic import BaseModel
from typing import List, Optional, Dict, Any

# --- Search Related ---

class SearchRequest(BaseModel):
    textQuery: str = ""
    uploadedImage: Optional[str] = None # Base64 string
    recallTopK: int = 20
    rerankTopK: int = 5
    threshold: float = 0.0
    searchMode: str # '文搜图' | '图搜图' | '混合搜索'

class ProcessStep(BaseModel):
    id: str
    name: str
    status: str # 'pending' | 'processing' | 'completed'
    progress: int
    duration: Optional[str] = None

class SearchResult(BaseModel):
    id: str
    imageUrl: str
    title: str
    description: Optional[str] = None
    score: float # 0-100
    relevanceScore: float # 0-1
    rerankScore: Optional[float] = None
    metadata: Optional[Dict[str, Any]] = None

class SearchResponse(BaseModel):
    results: List[SearchResult]
    processSteps: Optional[List[ProcessStep]] = None
    totalTime: float

# --- Agent Related ---

# 这里的 Models 主要用于文档生成，Agent 接口实际使用 SSE 流式输出，不直接返回 JSON
class InitRequest(BaseModel):
    milvus_uri: str = "http://localhost:19530"

class InitResponse(BaseModel):
    status: str
    message: str

class AgentChatRequest(BaseModel):
    message: str
    image: Optional[str] = None # Base64 string
