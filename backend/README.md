# 文搜图/图搜图 项目后端

## 快速启动

### 1. 环境准备
```bash
cd backend
cp .env.example .env
# 编辑 .env 填入您的 OPENAI_API_KEY
```

### 2. 安装依赖
```bash
pip install -r requirements.txt
```

### 3. 准备图片数据
将待检索的图片放入 `backend/data/images/` 目录。

### 4. 启动 Milvus (Docker)
```bash
docker run -d --name milvus -p 19530:19530 milvusdb/milvus:latest
```

### 5. 启动后端服务
```bash
python -m backend.main
# 或者使用启动脚本
cd ..
./run_backend.sh
```

服务将运行在 `http://localhost:8000`

## API 端点

### 检索模式
- `POST /api/search` - 统一检索接口 (文搜图/图搜图/混合搜索)

### 智能体模式
- `GET /api/agent/chat` - Agent 对话接口 (SSE)

## 项目结构

```
backend/
├── main.py              # 应用入口
├── config.py            # 配置管理
├── schemas.py           # Pydantic 模型
├── core/
│   ├── retrieval.py     # 检索引擎 (基于 08_Qwen3_VL_LlamaIndex)
│   ├── agent.py         # Agent 管理 (基于 09_Qwen3_VL_Agentic_LlamaIndex)
│   └── utils.py         # 工具函数
└── routers/
    ├── search.py        # 检索路由
    └── agent.py         # Agent 路由
```

## 技术栈

- **框架**: FastAPI
- **检索**: LlamaIndex + Qwen3-VL-Embedding (512维)
- **Agent**: LangChain 1.0 + LangGraph
- **向量数据库**: Milvus
- **模型**: Qwen3-VL-Embedding-2B, Qwen3-VL-Reranker-2B

## 注意事项

1. 首次运行会从 ModelScope 下载模型（约 5GB）
2. 确保 Milvus 服务已启动
3. 检索引擎会在首次请求时懒加载初始化
