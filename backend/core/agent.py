import json
import asyncio
import base64
import os
from pathlib import Path
from typing import AsyncGenerator
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver
from langchain.tools import tool
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage

from backend.core.retrieval import retrieval_engine

# ============================================================
# 全局LLM实例（避免重复创建）
# ============================================================

# 用于Agent的LLM实例（在AgentManager初始化时创建）
_agent_llm = None

# 用于describe_image工具的LLM实例（全局，避免每次调用都创建）
# 根据配置选择使用本地 Ollama 或远程 API
USE_LOCAL_LLM = os.getenv("USE_LOCAL_LLM", "false").lower() == "true"

if USE_LOCAL_LLM:
    # 本地 Ollama
    OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    OLLAMA_VISION_MODEL = os.getenv("OLLAMA_VISION_MODEL", "llava")
    print(f"🔧 使用本地 Ollama Vision 模型: {OLLAMA_VISION_MODEL}")
    _vision_llm = ChatOpenAI(
        model=OLLAMA_VISION_MODEL,
        temperature=0,
        base_url=f"{OLLAMA_BASE_URL}/v1",
        api_key="ollama"  # Ollama 不需要真实 key
    )
else:
    # 远程硅基流动
    SILICONFLOW_API_KEY = os.getenv("SILICONFLOW_API_KEY")
    SILICONFLOW_BASE_URL = os.getenv("SILICONFLOW_BASE_URL", "https://api.siliconflow.cn/v1")
    SILICONFLOW_VISION_MODEL = os.getenv("SILICONFLOW_VISION_MODEL", "Qwen/Qwen2-VL-7B-Instruct")
    print(f"🔧 使用硅基流动 Vision 模型: {SILICONFLOW_VISION_MODEL}")
    _vision_llm = ChatOpenAI(
        model=SILICONFLOW_VISION_MODEL,
        temperature=0,
        api_key=SILICONFLOW_API_KEY,
        base_url=SILICONFLOW_BASE_URL
    ) 

# ============================================================
# Tools 定义 (需要在此重新定义以避免循环导入问题)
# ============================================================

@tool
def search_images(query: str, image_path: str = None) -> str:
    """
    多模态图像搜索工具。
    Args:
        query: 文本查询描述
        image_path: 图片路径 (本地绝对路径)
    """
    try:
        if image_path:
             # 图文混合 / 图搜图
             results = retrieval_engine.image_to_image_search(image_path, query if query else None)
        else:
             results = retrieval_engine.text_to_image_search(query)
             
        if not results:
            return json.dumps({"success": False, "message": "未找到相关图片", "results": []})
            
        # 返回结构化数据供 Agent Manager 使用
        return json.dumps({
            "success": True,
            "message": f"找到 {len(results)} 张相关图片",
            "results": results  # 完整的 SearchResult 数据
        }, ensure_ascii=False)
    except Exception as e:
        return json.dumps({"success": False, "message": f"检索出错: {str(e)}", "results": []})

@tool
def describe_image(image_path: str) -> str:
    """使用 GPT-4o 描述图片内容"""
    if not Path(image_path).exists():
        return "❌ 图片不存在"
        
    try:
        # 读取图片并编码
        with open(image_path, "rb") as image_file:
            encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
        
        # 使用全局LLM实例（避免重复创建）
        msg = HumanMessage(content=[
            {"type": "text", "text": "请详细描述这张图片的内容，包括主要物体、场景和显著特征。"},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{encoded_string}"}}
        ])
        
        response = _vision_llm.invoke([msg])
        return f"📸 图片描述 ({Path(image_path).name}):\n{response.content}"
        
    except Exception as e:
        return f"❌ 描述失败: {str(e)}"

# ============================================================
# Agent Manager
# ============================================================

class AgentManager:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(AgentManager, cls).__new__(cls)
            cls._instance.agent = None
            cls._instance.config = {"configurable": {"thread_id": "session_default"}}
        return cls._instance

    def initialize(self):
        global _agent_llm

        if self.agent:
            return

        # 创建Agent的LLM实例（仅初始化一次）
        if _agent_llm is None:
            USE_LOCAL_LLM = os.getenv("USE_LOCAL_LLM", "false").lower() == "true"

            if USE_LOCAL_LLM:
                # 本地 Ollama
                OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
                OLLAMA_LLM_MODEL = os.getenv("OLLAMA_LLM_MODEL", "qwen3:8b")
                print(f"🤖 Agent 使用本地 Ollama 模型: {OLLAMA_LLM_MODEL}")
                _agent_llm = ChatOpenAI(
                    model=OLLAMA_LLM_MODEL,
                    temperature=0,
                    base_url=f"{OLLAMA_BASE_URL}/v1",
                    api_key="ollama"
                )
            else:
                # 远程硅基流动
                SILICONFLOW_API_KEY = os.getenv("SILICONFLOW_API_KEY")
                SILICONFLOW_BASE_URL = os.getenv("SILICONFLOW_BASE_URL", "https://api.siliconflow.cn/v1")
                SILICONFLOW_LLM_MODEL = os.getenv("SILICONFLOW_LLM_MODEL", "Qwen/Qwen2-VL-7B-Instruct")
                print(f"🤖 Agent 使用硅基流动模型: {SILICONFLOW_LLM_MODEL}")
                _agent_llm = ChatOpenAI(
                    model=SILICONFLOW_LLM_MODEL,
                    temperature=0,
                    api_key=SILICONFLOW_API_KEY,
                    base_url=SILICONFLOW_BASE_URL
                )
        tools = [search_images, describe_image]
        
        system_prompt = """你是一个多模态检索助手。
        工具策略:
        1. 找图 -> search_images
        2. 看图 -> describe_image
        
        请用中文回答。
        如果找到了图片，请在最终回复中简要总结图片内容。
        不要直接返回图片路径列表，而是用自然语言描述。
        """
        
        # 使用 create_agent (封装 LangGraph)
        self.agent = create_agent(
            model=_agent_llm,
            tools=tools,
            system_prompt=system_prompt,
            checkpointer=InMemorySaver()
        )
        print("🤖 Agent initialized.")

    async def chat_stream(self, query: str, image_path: str = None) -> AsyncGenerator[str, None]:
        if not self.agent:
            self.initialize()
            
        content = query
        if image_path:
            content += f"\n[参考图片路径: {image_path}]"
            
        # LangGraph Stream
        # 由于 LangGraph 的 stream 是同步的 generator (在这环境中)，我们需要用 iterate
        # 这里模拟异步 yield
        
        # 为了对接前端 SSE，我们需要发送特定格式的 Event:
        # thinking, tool_call, process, tool_result, summary, complete
        
        try:
            # 1. Start Thinking
            yield self._format_sse("thinking", {"content": "正在分析您的需求...", "timestamp": _ts()})
            
            async for event in self._run_agent_async(content):
                yield event
                
            yield self._format_sse("complete", {})
            
        except Exception as e:
            yield self._format_sse("thinking", {"content": f"发生错误: {e}", "timestamp": _ts()})
            yield self._format_sse("complete", {})

    async def _run_agent_async(self, content):
        """Helper to run synchronous agent stream in async way if needed, 
           or just iterate if library supports it."""
        
        # 这里简化处理：假设 agent.stream 是同步的，我们直接遍历
        # 实际生产中应放入 thread pool
        
        events = self.agent.stream(
            {"messages": [{"role": "user", "content": content}]},
            config=self.config,
            stream_mode="values"
        )
        
        for event in events:
            if "messages" in event:
                msg = event["messages"][-1]
                
                if msg.type == "ai":
                    if hasattr(msg, 'tool_calls') and msg.tool_calls:
                        # Event: Tool Call
                        tool_call = msg.tool_calls[0]
                        yield self._format_sse("tool_call", {
                            "toolName": tool_call['name'],
                            "timestamp": _ts()
                        })
                        # Event: Process update
                        yield self._format_sse("process", {
                             "stepId": str(tool_call['id'] or '1'),
                             "progress": 50,
                             "status": "processing"
                        })
                    else:
                        # Final Answer (Summary)
                        yield self._format_sse("summary", {
                            "content": msg.content,
                            "done": True
                        })
                        
                elif msg.type == "tool":
                     # Tool Result - 解析结构化数据并发送给前端
                     try:
                         tool_result = json.loads(msg.content)
                         if tool_result.get("success") and tool_result.get("results"):
                             # 发送结构化的图片结果
                             yield self._format_sse("results", {
                                 "results": tool_result["results"]
                             })
                     except (json.JSONDecodeError, KeyError):
                         # 降级处理：非结构化工具结果
                         pass
                     
                     yield self._format_sse("process", {
                             "stepId": msg.tool_call_id,
                             "progress": 100,
                             "status": "completed"
                     })
            
            # 让出控制权，模拟流式
            await asyncio.sleep(0.01)

    def _format_sse(self, event_type: str, data: dict) -> str:
        return f"event: {event_type}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"

import time
def _ts(): return str(time.time())

agent_manager = AgentManager()
