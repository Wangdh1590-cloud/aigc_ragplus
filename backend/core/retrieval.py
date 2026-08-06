import os
import torch
import numpy as np
from pathlib import Path
from typing import List, Dict, Any, Optional
from pydantic import Field

# 设置 HuggingFace 离线模式和镜像
os.environ['HF_ENDPOINT'] = 'https://hf-mirror.com'
os.environ['TRANSFORMERS_OFFLINE'] = '0'  # 允许联网但优先使用缓存

# LlamaIndex Core
from llama_index.core import VectorStoreIndex, StorageContext, SimpleDirectoryReader, QueryBundle, Settings
from llama_index.core.indices import MultiModalVectorStoreIndex
from llama_index.core.retrievers import QueryFusionRetriever
from llama_index.core.postprocessor.types import BaseNodePostprocessor
from llama_index.core.query_engine import RetrieverQueryEngine
from llama_index.core.embeddings import MultiModalEmbedding
from llama_index.core.schema import ImageNode, NodeWithScore
from llama_index.retrievers.bm25 import BM25Retriever

# 向量存储（支持 Milvus 和 ChromaDB）
try:
    from llama_index.vector_stores.milvus import MilvusVectorStore
    MILVUS_AVAILABLE = True
except ImportError:
    MILVUS_AVAILABLE = False

try:
    from llama_index.vector_stores.chroma import ChromaVectorStore
    import chromadb
    CHROMADB_AVAILABLE = True
except ImportError:
    CHROMADB_AVAILABLE = False

# ModelScope
try:
    from modelscope import snapshot_download
    MODELSCOPE_AVAILABLE = True
except ImportError:
    MODELSCOPE_AVAILABLE = False

from backend.config import (
    MODEL_CACHE_DIR, CAPTION_CACHE_DIR, EMBEDDING_MODEL_MS, RERANKER_MODEL_MS,
    MILVUS_URI
)
from backend.core.utils import get_image_url

EMBEDDING_DIM = 512

# ============================================================
# 辅助函数
# ============================================================

def download_model_from_modelscope(model_id: str, cache_dir: Path) -> str:
    if not MODELSCOPE_AVAILABLE:
        # Fallback for systems without modelscope
        return model_id 
        
    if os.environ.get("MODELSCOPE_CACHE") is None:
        os.environ["MODELSCOPE_CACHE"] = str(cache_dir)
        
    print(f"\n📥 从 ModelScope 下载: {model_id}")
    try:
        model_dir = snapshot_download(model_id, cache_dir=str(cache_dir), revision='master')
        return model_dir
    except Exception as e:
        print(f"⚠️ ModelScope 下载失败: {e}, 尝试直接使用 ID")
        return model_id

def load_caption_cache(cache_dir: Path = CAPTION_CACHE_DIR) -> Dict[str, str]:
    captions = {}
    if cache_dir and cache_dir.exists():
        for cache_file in cache_dir.glob("*.txt"):
            try:
                captions[cache_file.stem] = cache_file.read_text(encoding='utf-8')
            except:
                pass
    return captions

# ============================================================
# 模型类定义
# ============================================================

class Qwen3VLEmbedding:
    """Qwen3-VL-Embedding-2B 封装"""
    
    def __init__(self, model_path: str = None, output_dim: int = EMBEDDING_DIM, device: str = "auto"):
        from transformers import AutoModel, AutoProcessor
        from qwen_vl_utils import process_vision_info
        
        self.output_dim = output_dim
        self.process_vision_info = process_vision_info
        
        if device == "auto":
            if torch.cuda.is_available():
                self.device, dtype = "cuda", torch.bfloat16
            elif torch.backends.mps.is_available():
                self.device, dtype = "mps", torch.float16
            else:
                self.device, dtype = "cpu", torch.float32
        else:
            self.device, dtype = device, torch.float32
            
        print(f"🚀 初始化 Qwen3-VL-Embedding (设备: {self.device})")
        
        if model_path is None:
            if MODELSCOPE_AVAILABLE:
                model_path = download_model_from_modelscope(EMBEDDING_MODEL_MS, MODEL_CACHE_DIR)
            else:
                model_path = "Qwen/Qwen3-VL-Embedding-2B"
        
        self.processor = AutoProcessor.from_pretrained(model_path, trust_remote_code=True)
        self.model = AutoModel.from_pretrained(
            model_path, trust_remote_code=True, torch_dtype=dtype,
            device_map="auto" if self.device == "cuda" else None
        )
        
        if self.device != "cuda":
            self.model = self.model.to(self.device)
        self.model.eval()

    def _get_embedding_from_model(self, messages: list) -> np.ndarray:
        text = self.processor.apply_chat_template(messages, tokenize=False, add_generation_prompt=False)
        image_inputs, video_inputs = self.process_vision_info(messages)
        
        inputs = self.processor(
            text=[text], images=image_inputs, videos=video_inputs,
            return_tensors="pt", padding=True
        ).to(self.device)
        
        with torch.no_grad():
            outputs = self.model(**inputs, output_hidden_states=True)
            embedding = outputs.hidden_states[-1].mean(dim=1).squeeze()
        
        embedding = embedding.cpu().numpy().astype(np.float32)
        
        # L2 Normalization
        norm = np.linalg.norm(embedding)
        if norm > 0:
            embedding = embedding / norm
            
        if self.output_dim and len(embedding) > self.output_dim:
            embedding = embedding[:self.output_dim]
        return embedding
    
    def encode_text(self, text: str) -> np.ndarray:
        messages = [{"role": "user", "content": [{"type": "text", "text": text}]}]
        return self._get_embedding_from_model(messages)
    
    def encode_image(self, image_path: str) -> np.ndarray:
        from PIL import Image
        image = Image.open(image_path).convert("RGB")
        messages = [{
            "role": "user", 
            "content": [
                {"type": "image", "image": image},
                {"type": "text", "text": "Describe this image."}
            ]
        }]
        return self._get_embedding_from_model(messages)


class Qwen3VLMultiModalEmbedding(MultiModalEmbedding):
    """Qwen3-VL 的 LlamaIndex 多模态适配器"""
    
    model_config = {"arbitrary_types_allowed": True, "extra": "allow"}
    
    def __init__(self, qwen3_embedder: Qwen3VLEmbedding):
        super().__init__(embed_batch_size=1, model_name="Qwen3-VL-Embedding-2B")
        object.__setattr__(self, 'qwen3_embedder', qwen3_embedder)
    
    def _get_text_embedding(self, text: str) -> List[float]:
        return self.qwen3_embedder.encode_text(text).tolist()
    
    def _get_query_embedding(self, query: str) -> List[float]:
        return self.qwen3_embedder.encode_text(query).tolist()
    
    def _get_image_embedding(self, img_file_path: str) -> List[float]:
        return self.qwen3_embedder.encode_image(img_file_path).tolist()
    
    async def _aget_text_embedding(self, text: str) -> List[float]:
        return self._get_text_embedding(text)
    
    async def _aget_query_embedding(self, query: str) -> List[float]:
        return self._get_query_embedding(query)
    
    async def _aget_image_embedding(self, img_file_path: str) -> List[float]:
        return self._get_image_embedding(img_file_path)


class Qwen3VLNodePostprocessor(BaseNodePostprocessor):
    """Qwen3-VL-Reranker-2B 的 LlamaIndex NodePostprocessor 实现"""
    
    top_n: int = Field(default=5, description="Number of top results to return")
    model: Any = Field(default=None, description="Reranker model instance")
    
    def __init__(self, model_path: str = None, top_n: int = 5, model_instance: Any = None, **kwargs):
        super().__init__(top_n=top_n, **kwargs)
        
        if model_instance:
            object.__setattr__(self, 'model', model_instance)
            return

        print(f"\n🔧 加载 Qwen3-VL-Reranker-2B")
        if model_path is None:
            if MODELSCOPE_AVAILABLE:
                model_path = download_model_from_modelscope(RERANKER_MODEL_MS, MODEL_CACHE_DIR)
            else:
                model_path = "Qwen/Qwen3-VL-Reranker-2B"
        
        import sys, importlib.util
        script_path = Path(model_path) / "scripts" / "qwen3_vl_reranker.py"
        
        if not script_path.exists():
            # 尝试课程资料路径
            COURSE_MODEL_PATH = Path("/Users/mac/大模型资料/多模态RAG/七大场景llama-Index进阶实战/course_materials/06_多模态检索/models/qwen/Qwen3-VL-Reranker-2B")
            if (COURSE_MODEL_PATH / "scripts" / "qwen3_vl_reranker.py").exists():
                print(f"⚠️ Redirecting to course model path: {COURSE_MODEL_PATH}")
                model_path = str(COURSE_MODEL_PATH)
                script_path = COURSE_MODEL_PATH / "scripts" / "qwen3_vl_reranker.py"

        if not script_path.exists():
            # Fallback detection if scripts folder is structure differently after download
            print(f"⚠️ Reranker script not found at {script_path}, checking root...")
            
        spec = importlib.util.spec_from_file_location("qwen3_vl_reranker_script", script_path)
        reranker_module = importlib.util.module_from_spec(spec)
        sys.modules["qwen3_vl_reranker_script"] = reranker_module
        spec.loader.exec_module(reranker_module)
        
        OfficialReranker = reranker_module.Qwen3VLReranker
        object.__setattr__(self, 'model', OfficialReranker(model_name_or_path=model_path))
    
    @classmethod
    def class_name(cls) -> str:
        return "Qwen3VLNodePostprocessor"
    
    def _postprocess_nodes(self, nodes: List[NodeWithScore], query_bundle: Optional[QueryBundle] = None) -> List[NodeWithScore]:
        """支持文本和图片query的精排"""
        if not nodes or query_bundle is None:
            return nodes[:self.top_n]
        
        documents = []
        for node in nodes:
            # 兼容不同类型的 Node
            if hasattr(node.node, 'image_path') and node.node.image_path:
                image_path = node.node.image_path
            elif 'file_path' in node.node.metadata:
                image_path = node.node.metadata['file_path']
            else:
                continue
            documents.append({"image": str(Path(image_path).resolve())})
        
        if not documents:
            return nodes[:self.top_n]
        
        # 构造query字典，支持文本和图片
        query_dict = {}
        
        # 检查是否有图片query（存储在metadata中）
        if hasattr(query_bundle, 'image_path') and query_bundle.image_path:
            query_dict["image"] = str(Path(query_bundle.image_path).resolve())
        elif hasattr(query_bundle, 'custom_embedding_strs') and query_bundle.custom_embedding_strs:
            # 检查custom_embedding_strs中是否有图片路径
            for item in query_bundle.custom_embedding_strs:
                if isinstance(item, str) and Path(item).exists() and Path(item).suffix.lower() in ['.png', '.jpg', '.jpeg', '.gif']:
                    query_dict["image"] = str(Path(item).resolve())
                    break
        
        # 文本query
        if query_bundle.query_str:
            query_dict["text"] = query_bundle.query_str
            
        if not query_dict:
            # 既没有文本也没有图片，降级
            return nodes[:self.top_n]
            
        inputs = {
            "instruction": "Retrieve images or text relevant to the user's query.",
            "query": query_dict,
            "documents": documents,
            "fps": 1.0
        }
        
        scores = self.model.process(inputs)
        for i, score in enumerate(scores):
            nodes[i].score = float(score)
            
        nodes.sort(key=lambda x: x.score or 0.0, reverse=True)
        return nodes[:self.top_n]

# ============================================================
# Core Retrieval Engine
# ============================================================

class Qwen3VLRetrievalEngine:
    """封装多模态检索逻辑"""
    
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(Qwen3VLRetrievalEngine, cls).__new__(cls)
            cls._instance.initialized = False
        return cls._instance
    
    def __init__(self):
        if self.initialized:
            return
            
        self.embedder = None
        self.embed_adapter = None
        
        # 双索引系统
        self.multimodal_index = None  # 图搜图专用
        self.qwen_index = None        # 文搜图混合检索
        self.caption_index = None     # 文搜图混合检索
        self.bm25_retriever = None    # 文搜图混合检索
        
        self.reranker_model = None # Shared Reranker Model
        self.caption_cache = {}
        
    def initialize(self, image_dir: Path, use_reranker: bool = True):
        """初始化主要组件"""
        if self.initialized:
            print("⚠️ Engine already initialized, skipping.")
            return

        print("\n⚙️  初始化检索引擎...")

        # 1. 加载 Embedder（支持远程或本地）
        use_remote = os.getenv("USE_REMOTE_EMBEDDING", "false").lower() == "true"

        if use_remote:
            print("   🌐 使用远程 API（硅基流动）")
            from core.siliconflow_adapter import SiliconFlowMultiModalEmbedding

            self.embed_adapter = SiliconFlowMultiModalEmbedding(
                api_key=os.getenv("SILICONFLOW_API_KEY"),
                base_url=os.getenv("SILICONFLOW_BASE_URL", "https://api.siliconflow.cn/v1"),
                model=os.getenv("REMOTE_EMBEDDING_MODEL", "Qwen/Qwen3-VL-Embedding-8B"),
                output_dim=EMBEDDING_DIM
            )
            self.embedder = None  # 远程模式不需要本地 embedder
        else:
            print("   💻 使用本地模型")
            self.embedder = Qwen3VLEmbedding(output_dim=EMBEDDING_DIM)
            self.embed_adapter = Qwen3VLMultiModalEmbedding(self.embedder)

        # 🔧 设置全局 embed_model，防止 LlamaIndex fallback 到 OpenAI
        Settings.embed_model = self.embed_adapter
        print("   ✅ 全局 embed_model 已设置为 Qwen3-VL (本地模型)")

        # 🔧 设置全局 llm 为 None，禁用 LlamaIndex 的 LLM 功能（我们只用 Embedding）
        Settings.llm = None
        print("   ✅ 全局 llm 已禁用（仅使用 Embedding）")

        # 2. 加载 Caption Cache
        self.caption_cache = load_caption_cache()
        print(f"   加载 {len(self.caption_cache)} 条 Caption 缓存")
        
        # 3. 加载图片
        documents = SimpleDirectoryReader(
            input_dir=str(image_dir),
            required_exts=[".png", ".jpg", ".jpeg", ".gif"]
        ).load_data()
        print(f"   加载 {len(documents)} 张图片")
        
        # 4. 构建双索引系统
        self._build_indices(documents, image_dir)
        
        # 5. 加载 Reranker Model (Shared)
        if use_reranker:
            print(f"\n[3/3] 加载 Reranker 模型 (Shared)...")

            use_remote_reranker = os.getenv("USE_REMOTE_RERANKER", "false").lower() == "true"

            if use_remote_reranker:
                print("      使用远程 Reranker API（硅基流动）")
                from core.siliconflow_adapter import SiliconFlowRerankerPostprocessor
                # 创建一个临时实例来存储 reranker，后续可以共享
                temp_processor = SiliconFlowRerankerPostprocessor(
                    api_key=os.getenv("SILICONFLOW_API_KEY")
                )
                self.reranker_model = temp_processor.reranker
            else:
                print("      使用本地 Reranker 模型")
                # 检查是否指定了本地模型路径
                local_reranker_path = os.getenv("LOCAL_RERANKER_PATH")
                if local_reranker_path and Path(local_reranker_path).exists():
                    print(f"      📂 加载本地模型: {local_reranker_path}")
                    model_path = local_reranker_path
                else:
                    print("      📂 使用默认模型路径")
                    model_path = None
                # 使用临时 Postprocessor 加载模型，然后提取出来
                temp_processor = Qwen3VLNodePostprocessor(model_path=model_path)
                self.reranker_model = temp_processor.model

            print("      ✅ Reranker 模型加载完成")
            
        self.initialized = True
        print("✅ 检索引擎就绪")
        
    def _build_indices(self, documents, image_dir):
        print("   构建双索引系统 (统一512维)...")
        
        # ============ [1] 图片向量索引（图搜图 + 文搜图跨模态） ============
        print("   [1/2] 图片向量索引（图搜图）...")
        
        # 直接从 image_dir 获取图片路径
        image_paths = list(image_dir.glob("*.png")) + list(image_dir.glob("*.jpg")) + list(image_dir.glob("*.jpeg"))
        print(f"      📊 待处理图片数: {len(image_paths)}")
        
        # 使用 ImageNode（避免文本 embedding）
        image_nodes = []
        for img_path in image_paths:
            node = ImageNode(
                image_path=str(img_path),
                metadata={"file_path": str(img_path), "file_name": img_path.name}
            )
            image_nodes.append(node)
        
        print("      ⏳ 正在创建向量存储...")

        # 根据配置选择向量存储
        use_chromadb = os.getenv("USE_CHROMADB", "false").lower() == "true"

        if use_chromadb and CHROMADB_AVAILABLE:
            print("      使用 ChromaDB 本地存储")
            chroma_path = os.getenv("CHROMADB_PATH", "./chroma_data")
            chroma_client = chromadb.PersistentClient(path=chroma_path)
            chroma_collection = chroma_client.get_or_create_collection("qwen3_vl_image_only")
            image_store = ChromaVectorStore(chroma_collection=chroma_collection)
        elif MILVUS_AVAILABLE:
            print("      使用 Milvus 存储")
            image_store = MilvusVectorStore(
                uri=MILVUS_URI,
                collection_name="qwen3_vl_image_only",
                dim=EMBEDDING_DIM,
                overwrite=True,
                similarity_metric="IP"
            )
        else:
            raise RuntimeError("未找到可用的向量存储（Milvus 或 ChromaDB）")

        print("      ✅ 向量存储创建完成")

        import time
        start_time = time.time()

        # 检查 ChromaDB 是否已有缓存向量（避免每次启动重新调用远程 API）
        if use_chromadb and CHROMADB_AVAILABLE:
            existing_count = chroma_collection.count()
            if existing_count == len(image_nodes):
                print(f"      ⚡ 检测到缓存向量 ({existing_count} 条)，直接加载，跳过向量化")
                self.multimodal_index = VectorStoreIndex.from_vector_store(
                    vector_store=image_store,
                    embed_model=self.embed_adapter
                )
                elapsed = time.time() - start_time
                print(f"      ✅ 图搜图索引加载完成 (耗时: {elapsed:.1f}秒)")
            else:
                if existing_count > 0:
                    print(f"      ⚠️ 缓存数量不匹配 ({existing_count} ≠ {len(image_nodes)})，清空后重建...")
                    try:
                        chroma_client.delete_collection("qwen3_vl_image_only")
                    except Exception:
                        pass
                    chroma_collection = chroma_client.get_or_create_collection("qwen3_vl_image_only")
                    image_store = ChromaVectorStore(chroma_collection=chroma_collection)
                print(f"      ⏳ 重新向量化图片...")
                storage_context = StorageContext.from_defaults(vector_store=image_store)
                self.multimodal_index = VectorStoreIndex(
                    nodes=image_nodes,
                    storage_context=storage_context,
                    embed_model=self.embed_adapter,
                    show_progress=True
                )
                elapsed = time.time() - start_time
                print(f"      ✅ 图搜图索引完成 (耗时: {elapsed:.1f}秒)")
        else:
            # 使用 VectorStoreIndex，它只会对图片生成 embeddings
            storage_context = StorageContext.from_defaults(vector_store=image_store)
            self.multimodal_index = VectorStoreIndex(
                nodes=image_nodes,
                storage_context=storage_context,
                embed_model=self.embed_adapter,
                show_progress=True
            )

            elapsed = time.time() - start_time
            print(f"      ✅ 图搜图索引完成 (耗时: {elapsed:.1f}秒)")

        
        # ============ [2] 混合检索索引（文搜图） ============
        print("   [2/2] 混合检索索引（文搜图三路召回）...")
        
        # 构建 ImageNode
        nodes = []
        image_paths = list(image_dir.glob("*.png")) + list(image_dir.glob("*.jpg"))
        for image_path in image_paths:
            caption = self.caption_cache.get(image_path.stem, "")
            text = f"{image_path.name} {caption}" if caption else image_path.name
            node = ImageNode(
                text=text,
                image_path=str(image_path),
                metadata={"file_name": image_path.name, "file_path": str(image_path)}
            )
            nodes.append(node)
        
        # 路径1: Qwen3-VL 向量（图搜图 + 文搜图跨模态）
        use_chromadb = os.getenv("USE_CHROMADB", "false").lower() == "true"

        if use_chromadb and CHROMADB_AVAILABLE:
            chroma_path = os.getenv("CHROMADB_PATH", "./chroma_data")
            chroma_client = chromadb.PersistentClient(path=chroma_path)
            chroma_collection = chroma_client.get_or_create_collection("qwen3_vl_hybrid_agent")
            qwen_store = ChromaVectorStore(chroma_collection=chroma_collection)
        elif MILVUS_AVAILABLE:
            qwen_store = MilvusVectorStore(
                uri=MILVUS_URI,
                collection_name="qwen3_vl_hybrid_agent",
                dim=EMBEDDING_DIM,
                overwrite=True,
                similarity_metric="IP"
            )
        else:
            raise RuntimeError("未找到可用的向量存储（Milvus 或 ChromaDB）")

        # 检查 ChromaDB 是否已有缓存向量
        if use_chromadb and CHROMADB_AVAILABLE:
            existing_count = chroma_collection.count()
            if existing_count == len(nodes):
                print(f"      ⚡ 检测到缓存向量 ({existing_count} 条)，直接加载，跳过向量化")
                self.qwen_index = VectorStoreIndex.from_vector_store(
                    vector_store=qwen_store,
                    embed_model=self.embed_adapter
                )
            else:
                if existing_count > 0:
                    print(f"      ⚠️ 缓存数量不匹配 ({existing_count} ≠ {len(nodes)})，清空后重建...")
                    try:
                        chroma_client.delete_collection("qwen3_vl_hybrid_agent")
                    except Exception:
                        pass
                    chroma_collection = chroma_client.get_or_create_collection("qwen3_vl_hybrid_agent")
                    qwen_store = ChromaVectorStore(chroma_collection=chroma_collection)
                print(f"      ⏳ 重新向量化...")
                self.qwen_index = VectorStoreIndex(
                    nodes=nodes,
                    storage_context=StorageContext.from_defaults(vector_store=qwen_store),
                    embed_model=self.embed_adapter
                )
        else:
            self.qwen_index = VectorStoreIndex(
                nodes=nodes,
                storage_context=StorageContext.from_defaults(vector_store=qwen_store),
                embed_model=self.embed_adapter
            )
        
        # 路径2: Caption 文本向量 [已禁用 - 太慢]
        # 原因：Qwen3-VL 处理 37622 个文本块需要 5+ 小时
        # 替代：使用 BM25 进行文本关键词搜索
        """
        caption_nodes = [node for node in nodes if self.caption_cache.get(Path(node.image_path).stem)]
        if caption_nodes:
            caption_store = MilvusVectorStore(
                uri=MILVUS_URI,
                collection_name="qwen3_vl_caption_agent",
                dim=EMBEDDING_DIM,
                overwrite=True,
                similarity_metric="IP"
            )
            self.caption_index = VectorStoreIndex(
                caption_nodes,
                storage_context=StorageContext.from_defaults(vector_store=caption_store),
                embed_model=self.embed_adapter
            )
        """
        self.caption_index = None  # 禁用 Caption 向量索引
        
        # 路径3: BM25（文本关键词搜索）
        self.bm25_retriever = BM25Retriever.from_defaults(nodes=nodes, similarity_top_k=30)

        print("      ✅ 混合检索索引完成")

    def search(self, mode: str, query: str = None, image_path: Path = None, 
               recall_top_k: int = 30, rerank_top_k: int = 5, score_threshold: float = 0.0) -> List[Dict]:
        """统一检索入口"""
        if not self.initialized:
            raise RuntimeError("Engine not initialized. Call initialize() first.")
            
        if mode == '文搜图':
            return self.text_to_image_search(query, recall_top_k, rerank_top_k, score_threshold)
        elif mode == '图搜图':
            if not image_path: raise ValueError("Image path required for image search")
            return self.image_to_image_search(str(image_path), query=None, 
                                            recall_top_k=recall_top_k, rerank_top_k=rerank_top_k, score_threshold=score_threshold)
        elif mode == '混合搜索':
             if not image_path: raise ValueError("Image path required for hybrid search")
             return self.image_to_image_search(str(image_path), query=query, 
                                             recall_top_k=recall_top_k, rerank_top_k=rerank_top_k, score_threshold=score_threshold)
        else:
            raise ValueError(f"Unknown mode: {mode}")

    def add_image_to_index(self, image_path: Path, caption: str = "") -> Dict:
        """
        将新图片向量化并加入检索库（增量入库）
        图片向量插入 ChromaDB 两个集合后，检索会实时包含新图
        """
        import uuid
        image_path = Path(image_path)
        if not image_path.exists():
            return {"success": False, "message": f"图片不存在: {image_path}"}

        use_chromadb = os.getenv("USE_CHROMADB", "false").lower() == "true"
        if not (use_chromadb and CHROMADB_AVAILABLE):
            return {"success": False, "message": "当前未启用 ChromaDB，无法入库"}

        try:
            chroma_path = os.getenv("CHROMADB_PATH", "./chroma_data")
            chroma_client = chromadb.PersistentClient(path=chroma_path)

            # 1. 生成图片向量（用于图搜图）
            print(f"📥 向量化入库图片: {image_path.name}")
            image_embedding = self.embed_adapter._get_image_embedding(str(image_path))

            # 2. 插入图搜图集合
            col_image = chroma_client.get_or_create_collection("qwen3_vl_image_only")
            col_image.add(
                ids=[str(uuid.uuid4())],
                embeddings=[image_embedding],
                metadatas=[{"file_path": str(image_path), "file_name": image_path.name}]
            )

            # 3. 生成文本向量（用于文搜图，基于文件名 + caption）
            text = image_path.name
            if caption:
                text = f"{image_path.name} {caption}"
            text_embedding = self.embed_adapter._get_text_embedding(text)

            # 4. 插入文搜图集合
            col_hybrid = chroma_client.get_or_create_collection("qwen3_vl_hybrid_agent")
            col_hybrid.add(
                ids=[str(uuid.uuid4())],
                embeddings=[text_embedding],
                metadatas=[{"file_path": str(image_path), "file_name": image_path.name}],
                documents=[text]
            )

            print(f"✅ 图片已入库: {image_path.name} (图搜图 + 文搜图)")
            return {
                "success": True,
                "message": f"图片已入库: {image_path.name}",
                "imageUrl": get_image_url(image_path)
            }

        except Exception as e:
            print(f"❌ 入库失败: {e}")
            import traceback
            traceback.print_exc()
            return {"success": False, "message": f"入库失败: {str(e)}"}

    def text_to_image_search(self, query: str, recall_top_k: int = 30, rerank_top_k: int = 5, score_threshold: float = 0.0) -> List[Dict]:
        print(f"🔍 文搜图: {query} (Recall={recall_top_k}, Rerank={rerank_top_k}, Thresh={score_threshold})")
        retrievers = [self.qwen_index.as_retriever(similarity_top_k=recall_top_k), self.bm25_retriever]
        if self.caption_index:
            retrievers.append(self.caption_index.as_retriever(similarity_top_k=recall_top_k))
            
        fusion_retriever = QueryFusionRetriever(
            retrievers=retrievers,
            similarity_top_k=recall_top_k,  # Initial recall count
            num_queries=1,
            mode="reciprocal_rerank",
            use_async=False
        )
        
        if self.reranker_model:
            # 判断是远程还是本地 Reranker
            use_remote_reranker = os.getenv("USE_REMOTE_RERANKER", "false").lower() == "true"

            if use_remote_reranker:
                from core.siliconflow_adapter import SiliconFlowRerankerPostprocessor
                reranker = SiliconFlowRerankerPostprocessor(
                    api_key=os.getenv("SILICONFLOW_API_KEY"),
                    top_n=recall_top_k
                )
            else:
                # Create lightweight postprocessor with shared model
                # FIX: Rerank ALL recalled nodes (not just top K) to maximize candidates for threshold filtering
                reranker = Qwen3VLNodePostprocessor(top_n=recall_top_k, model_instance=self.reranker_model)

            query_engine = RetrieverQueryEngine(
                retriever=fusion_retriever,
                node_postprocessors=[reranker]
            )
            response = query_engine.query(query)
            results = response.source_nodes
        else:
            results = fusion_retriever.retrieve(query)[:rerank_top_k]
            
        # Apply Threshold Filtering
        filtered_results = [r for r in results if (r.score or 0.0) >= score_threshold]
        
        # Ensure count matches rerank_top_k
        final_results = filtered_results[:rerank_top_k]
        
        print(f"   📊 最终结果: {len(final_results)} (过滤前: {len(results)})")
            
        return self._format_results(final_results)

    def image_to_image_search(self, image_path: str, query: str = None, 
                              recall_top_k: int = 30, rerank_top_k: int = 5, score_threshold: float = 0.0) -> List[Dict]:
        query_path = Path(image_path)
        print(f"🖼️ 图搜图: {query_path.name} (Query='{query}', Recall={recall_top_k}, Rerank={rerank_top_k}, Thresh={score_threshold})")
        
        # 1. 生成查询图片的 embedding
        query_embedding = self.embed_adapter._get_image_embedding(str(query_path))
        
        # 2. 使用 VectorStoreIndex 检索
        top_k_retrieve = recall_top_k if self.reranker_model else (rerank_top_k + 1)
        retriever = self.multimodal_index.as_retriever(similarity_top_k=top_k_retrieve)
        
        # 3. 使用 embedding 检索
        query_bundle = QueryBundle(query_str="", embedding=query_embedding)
        results = retriever.retrieve(query_bundle)
        
        # 过滤自身
        results = [r for r in results if Path(r.node.metadata.get('file_path', '')).resolve() != query_path.resolve()]

        # 使用 Reranker 精排
        if self.reranker_model:
            use_remote_reranker = os.getenv("USE_REMOTE_RERANKER", "false").lower() == "true"

            if use_remote_reranker:
                from core.siliconflow_adapter import SiliconFlowRerankerPostprocessor
                reranker = SiliconFlowRerankerPostprocessor(
                    api_key=os.getenv("SILICONFLOW_API_KEY"),
                    top_n=rerank_top_k
                )
            else:
                reranker = Qwen3VLNodePostprocessor(top_n=rerank_top_k, model_instance=self.reranker_model)

            if query:
                # 有文本约束：图文混合精排
                print(f"   🔄 图文混合精排 (文本约束: '{query}')")
                query_bundle = QueryBundle(query_str=query)
                query_bundle.image_path = str(query_path)
            else:
                # 纯图搜图：使用图片作为query精排
                print(f"   🔄 使用图片query进行精排")
                query_bundle = QueryBundle(query_str="", custom_embedding_strs=[str(query_path)])

            # 图片-图片 Reranker 每候选极慢（>2s），只处理前 max(rerank_top_k, 6) 个候选
            # Reranker 只返回 top_n，处理过多候选收益有限而耗时巨大
            max_candidates = max(rerank_top_k, 6)
            if len(results) > max_candidates:
                print(f"   ⚡ 限制 Reranker 候选数: {len(results)} -> {max_candidates}")
                results = results[:max_candidates]
            results = reranker._postprocess_nodes(results, query_bundle)

        # Apply Threshold Filtering
        filtered_results = [r for r in results if (r.score or 0.0) >= score_threshold]
        final_results = filtered_results[:rerank_top_k]
        
        print(f"   📊 最终结果: {len(final_results)} (过滤前: {len(results)})")
        
        return self._format_results(final_results)

    def _format_results(self, results) -> List[Dict]:
        formatted = []
        for i, res in enumerate(results, 1):
            file_path = Path(res.node.metadata.get("file_path"))
            
            # 使用 get_image_url 将本地路径转为 URL
            image_url = get_image_url(file_path)
            
            formatted.append({
                "id": str(i),
                "imageUrl": image_url, # URL
                "title": res.node.metadata.get("file_name"),
                "score": round(float(res.score) * 100, 2), # 0-100 scale
                "relevanceScore": res.score,
                "metadata": res.node.metadata
            })
        return formatted

# 单例导出
retrieval_engine = Qwen3VLRetrievalEngine()
