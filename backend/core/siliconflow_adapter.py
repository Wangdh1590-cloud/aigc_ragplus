"""
硅基流动远程 API 适配器
使用 Qwen3-VL-Embedding-8B 进行多模态向量检索
"""
import os
import base64
import requests
from pathlib import Path
from typing import List, Union, Any
from openai import OpenAI
from llama_index.core.embeddings import MultiModalEmbedding
from llama_index.core.postprocessor.types import BaseNodePostprocessor
from llama_index.core.schema import NodeWithScore, QueryBundle
from pydantic import Field

class SiliconFlowEmbedding:
    """硅基流动多模态 Embedding 适配器"""

    def __init__(
        self,
        api_key: str = None,
        base_url: str = "https://api.siliconflow.cn/v1",
        model: str = "Qwen/Qwen3-VL-Embedding-8B",
        output_dim: int = 4096
    ):
        self.api_key = api_key or os.getenv("SILICONFLOW_API_KEY")
        self.base_url = base_url
        self.model = model
        self.output_dim = output_dim

        self.client = OpenAI(
            api_key=self.api_key,
            base_url=self.base_url
        )

        print(f"✅ 初始化硅基流动 Embedding: {model} (维度: {output_dim})")

    def _encode_image_to_base64(self, image_path: str) -> str:
        """将图片编码为 base64"""
        with open(image_path, "rb") as f:
            return base64.b64encode(f.read()).decode('utf-8')

    def get_text_embedding(self, text: str) -> List[float]:
        """获取文本向量"""
        try:
            response = self.client.embeddings.create(
                model=self.model,
                input=text
            )
            embedding = response.data[0].embedding

            # 如果需要降维到指定维度
            if len(embedding) > self.output_dim:
                embedding = embedding[:self.output_dim]

            return embedding

        except Exception as e:
            print(f"❌ 文本向量化失败: {e}")
            raise

    def _get_image_mime_type(self, image_path: str) -> str:
        """根据文件后缀判断图片 MIME 类型"""
        ext = Path(image_path).suffix.lower()
        mime_map = {
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".gif": "image/gif",
            ".webp": "image/webp",
            ".bmp": "image/bmp",
        }
        return mime_map.get(ext, "image/jpeg")

    def get_image_embedding(self, image_path: str) -> List[float]:
        """
        获取图像向量

        硅基流动 Qwen3-VL-Embedding API 的正确图片格式：
        input = [{"image": "data:image/png;base64,xxx"}]
        """
        try:
            image_base64 = self._encode_image_to_base64(image_path)
            mime = self._get_image_mime_type(image_path)
            data_uri = f"data:{mime};base64,{image_base64}"

            response = self.client.embeddings.create(
                model=self.model,
                input=[{"image": data_uri}]
            )

            embedding = response.data[0].embedding

            if len(embedding) > self.output_dim:
                embedding = embedding[:self.output_dim]

            return embedding

        except Exception as e:
            print(f"❌ 图像向量化失败: {e}")
            # 如果失败，可能需要先用视觉模型生成描述，再用文本 embedding
            print("   尝试使用图像描述...")
            return self._image_to_text_embedding(image_path)

    def _image_to_text_embedding(self, image_path: str) -> List[float]:
        """
        备用方案：图像 -> 描述 -> 向量
        使用 Qwen3-VL 视觉模型生成图片描述，再向量化
        """
        try:
            # 1. 用视觉模型生成描述
            image_base64 = self._encode_image_to_base64(image_path)

            response = self.client.chat.completions.create(
                model="Qwen/Qwen3-VL-32B-Instruct",
                messages=[{
                    "role": "user",
                    "content": [
                        {"type": "text", "text": "详细描述这张图片的内容"},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{image_base64}"
                            }
                        }
                    ]
                }]
            )

            description = response.choices[0].message.content
            print(f"   生成描述: {description[:50]}...")

            # 2. 将描述向量化
            return self.get_text_embedding(description)

        except Exception as e:
            print(f"❌ 备用方案也失败: {e}")
            raise


class SiliconFlowReranker:
    """硅基流动 Reranker 适配器"""

    def __init__(
        self,
        api_key: str = None,
        base_url: str = "https://api.siliconflow.cn/v1",
        model: str = "Qwen/Qwen3-VL-Reranker-8B"
    ):
        self.api_key = api_key or os.getenv("SILICONFLOW_API_KEY")
        self.base_url = base_url
        self.model = model
        self.client = OpenAI(api_key=self.api_key, base_url=self.base_url)

        print(f"✅ 初始化硅基流动 Reranker: {model}")

    def rerank(self, query: str, documents: List[str], top_k: int = 5) -> List[dict]:
        """
        重排序文档（批量打分优化版）
        """
        try:
            # 批量打分：一次性对所有文档打分
            prompt = f"""请对以下文档与查询的相关性打分（0-100分）。

查询: {query}

文档列表：
"""
            for idx, doc in enumerate(documents):
                # 限制每个文档长度避免 token 超限
                doc_preview = doc[:200] if len(doc) > 200 else doc
                prompt += f"{idx}. {doc_preview}\n"

            prompt += "\n请只返回每个文档的分数，格式：0:分数,1:分数,2:分数...（用逗号分隔，不要其他内容）"

            response = self.client.chat.completions.create(
                model="Qwen/Qwen2.5-7B-Instruct",
                messages=[{"role": "user", "content": prompt}],
                max_tokens=100,
                temperature=0
            )

            score_text = response.choices[0].message.content.strip()

            # 解析分数：格式 "0:85,1:72,2:90"
            results = []
            try:
                score_pairs = score_text.split(',')
                for pair in score_pairs:
                    if ':' in pair:
                        idx_str, score_str = pair.split(':')
                        idx = int(idx_str.strip())
                        score = float(score_str.strip())
                        if 0 <= idx < len(documents):
                            results.append({
                                "index": idx,
                                "document": documents[idx],
                                "score": score / 100.0  # 归一化到 0-1
                            })
            except Exception as e:
                print(f"⚠️ 分数解析失败: {e}, 原始输出: {score_text}")
                # 降级：返回原始顺序
                results = [{"index": i, "document": doc, "score": 0.5}
                          for i, doc in enumerate(documents)]

            # 如果解析结果不完整，补充缺失的文档
            if len(results) < len(documents):
                existing_indices = {r["index"] for r in results}
                for idx, doc in enumerate(documents):
                    if idx not in existing_indices:
                        results.append({
                            "index": idx,
                            "document": doc,
                            "score": 0.3  # 给缺失的文档低分
                        })

            # 按分数排序
            results.sort(key=lambda x: x["score"], reverse=True)
            return results[:top_k]

        except Exception as e:
            print(f"❌ Rerank 失败: {e}")
            # 返回原始顺序
            return [{"index": i, "document": doc, "score": 1.0}
                    for i, doc in enumerate(documents[:top_k])]


class SiliconFlowRerankerPostprocessor(BaseNodePostprocessor):
    """LlamaIndex 兼容的硅基流动 Reranker"""

    top_n: int = Field(default=5, description="返回的顶部结果数")
    reranker: Any = Field(default=None, description="Reranker 实例")

    def __init__(self, api_key: str = None, top_n: int = 5, **kwargs):
        super().__init__(top_n=top_n, **kwargs)
        object.__setattr__(self, 'reranker', SiliconFlowReranker(api_key=api_key))

    def _postprocess_nodes(
        self,
        nodes: List[NodeWithScore],
        query_bundle: QueryBundle = None
    ) -> List[NodeWithScore]:
        """重排序节点"""
        if not query_bundle or not nodes:
            return nodes

        query = query_bundle.query_str
        documents = [node.node.get_content() for node in nodes]

        # 调用 rerank
        rerank_results = self.reranker.rerank(query, documents, top_k=self.top_n)

        # 构建新的 NodeWithScore 列表
        reranked_nodes = []
        for result in rerank_results:
            idx = result["index"]
            score = result["score"]
            original_node = nodes[idx]
            # 更新分数
            reranked_nodes.append(
                NodeWithScore(node=original_node.node, score=score)
            )

        return reranked_nodes[:self.top_n]


class SiliconFlowMultiModalEmbedding(MultiModalEmbedding):
    """LlamaIndex 兼容的硅基流动多模态 Embedding"""

    model_config = {"arbitrary_types_allowed": True, "extra": "allow"}

    def __init__(
        self,
        api_key: str = None,
        base_url: str = "https://api.siliconflow.cn/v1",
        model: str = "Qwen/Qwen3-VL-Embedding-8B",
        output_dim: int = 512,
        **kwargs
    ):
        super().__init__(embed_batch_size=1, model_name=model)

        self.embedder = SiliconFlowEmbedding(
            api_key=api_key,
            base_url=base_url,
            model=model,
            output_dim=output_dim
        )

    def _get_text_embedding(self, text: str) -> List[float]:
        """文本向量化"""
        return self.embedder.get_text_embedding(text)

    def _get_query_embedding(self, query: str) -> List[float]:
        """查询向量化"""
        return self.embedder.get_text_embedding(query)

    def _get_image_embedding(self, img_file_path: str) -> List[float]:
        """图像向量化"""
        return self.embedder.get_image_embedding(img_file_path)

    async def _aget_text_embedding(self, text: str) -> List[float]:
        return self._get_text_embedding(text)

    async def _aget_query_embedding(self, query: str) -> List[float]:
        return self._get_query_embedding(query)

    async def _aget_image_embedding(self, img_file_path: str) -> List[float]:
        return self._get_image_embedding(img_file_path)


# 测试代码
if __name__ == "__main__":
    # 测试
    embedder = SiliconFlowEmbedding(
        api_key="sk-gxxkjcxqjgvbhgdetttiorlrpvzutzogguhunhzxchxlbpou"
    )

    # 测试文本
    text_vec = embedder.get_text_embedding("一只可爱的猫")
    print(f"文本向量维度: {len(text_vec)}")

    # 测试图片（如果有）
    # image_vec = embedder.get_image_embedding("test.jpg")
    # print(f"图像向量维度: {len(image_vec)}")
