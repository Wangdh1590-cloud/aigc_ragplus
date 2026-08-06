# 多模态RAG检索演示系统 - 代码结构说明

## 📁 项目结构

```
/
├── types/
│   └── index.ts                 # 统一的TypeScript类型定义
├── utils/
│   ├── mockData.ts             # 模拟数据生成工具
│   ├── processSimulator.ts    # 检索流程模拟工具
│   └── agentSimulator.ts       # 智能体响应模拟工具
├── components/
│   ├── Header.tsx              # 头部导航（检索/智能体模式切换）
│   ├── UnifiedSearchInput.tsx  # 统一搜索输入组件
│   ├── ProcessVisualization.tsx # 检索流程可视化
│   ├── ResultCard.tsx          # 结果卡片
│   ├── ResultDetail.tsx        # 结果详情弹窗
│   ├── ComparisonPanel.tsx     # 对比面板
│   ├── QuickExamples.tsx       # 快速示例
│   ├── AgentChat.tsx           # 智能体对话界面
│   ├── AgentInput.tsx          # 智能体输入框
│   ├── AgentMessage.tsx        # 智能体消息组件
│   └── ImageLightbox.tsx       # 图片放大查看
└── App.tsx                      # 主应用入口
```

## 🎯 核心类型定义 (`/types/index.ts`)

### 1. ProcessStep - 检索步骤
```typescript
interface ProcessStep {
  id: string;
  name: string;
  status: 'pending' | 'processing' | 'completed';
  progress: number;      // 0-100
  duration?: string;     // 如 '0.8s'
}
```

### 2. SearchResult - 检索结果
```typescript
interface SearchResult {
  id: string;
  imageUrl: string;
  title: string;
  description?: string;
  score?: number;           // 相关度分数 (0-100)
  relevanceScore?: number;  // 召回分数 (0-1)
  rerankScore?: number;     // 重排序分数 (0-1)
  tags?: string[];
  category?: string;
  dimensions?: string;
  format?: string;
  metadata?: {
    filename?: string;
    uploadTime?: string;
    fileSize?: string;
  };
}
```

### 3. ThinkingItem - 智能体思考项
```typescript
interface ThinkingItem {
  type: 'text' | 'tool_call' | 'tool_result';
  content: string;
  toolName?: string;
  toolStatus?: 'running' | 'completed';
  timestamp?: string;
  processSteps?: ProcessStep[];
}
```

### 4. Message - 对话消息
```typescript
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: {
    text?: string;
    image?: string;
    thinking?: ThinkingItem[];
    results?: SearchResult[];
    summary?: string;
  };
  timestamp: string;
  isStreaming?: boolean;
  isThinkingComplete?: boolean;
}
```

## 🔌 后端对接指南

### 检索模式对接

#### 1. 统一搜索接口
**位置**: `App.tsx` 的 `handleSearch` 函数

**请求参数**:
```typescript
{
  textQuery: string;          // 文本查询
  uploadedImage: string | null; // 图片Base64
  recallTopK: number;         // 召回数量
  rerankTopK: number;         // 重排序数量
  threshold: number;          // 阈值
  searchMode: '文搜图' | '图搜图' | '混合搜索';
}
```

**响应格式**:
```typescript
{
  results: SearchResult[];    // 检索结果数组
  processSteps: ProcessStep[]; // 流程步骤（可选）
  totalTime: number;          // 总耗时(秒)
}
```

**对接步骤**:
1. 替换 `App.tsx` 中的 `handleSearch` 函数
2. 删除模拟流程 `simulateRetrievalProcess`
3. 调用真实API: `await fetch('/api/search', { method: 'POST', body: JSON.stringify(params) })`
4. 更新状态: `setSearchResults(response.results)`

---

### 智能体模式对接

#### 1. 对话接口
**位置**: `components/AgentChat.tsx` 的 `handleSendMessage` 函数

**请求参数**:
```typescript
{
  message: {
    text: string;
    image: string | null;
  };
  recallTopK: number;
  rerankTopK: number;
  conversationId?: string;   // 对话ID（多轮对话）
}
```

**响应格式（流式SSE）**:
```typescript
// Event 1: thinking_start
{
  type: 'thinking',
  data: {
    content: '分析用户输入...',
    timestamp: string;
  }
}

// Event 2: tool_call_start
{
  type: 'tool_call',
  data: {
    toolName: 'multimodal_retrieval',
    timestamp: string;
  }
}

// Event 3: process_update
{
  type: 'process',
  data: {
    stepId: '1',
    progress: 50,
    status: 'processing'
  }
}

// Event 4: tool_result
{
  type: 'tool_result',
  data: {
    results: SearchResult[];
  }
}

// Event 5: summary_stream
{
  type: 'summary',
  data: {
    content: string;
    done: boolean;
  }
}

// Event 6: complete
{
  type: 'complete'
}
```

**对接步骤**:
1. 替换 `utils/agentSimulator.ts` 中的 `simulateAgentResponse`
2. 使用 EventSource 或 fetch 实现SSE连接
3. 根据事件类型更新消息状态

**SSE对接示例**:
```typescript
const eventSource = new EventSource(`/api/agent/chat?message=${encodeURIComponent(text)}`);

eventSource.addEventListener('thinking', (e) => {
  const data = JSON.parse(e.data);
  addThinkingItem(messageId, { type: 'text', content: data.content }, updateMessage);
});

eventSource.addEventListener('tool_call', (e) => {
  const data = JSON.parse(e.data);
  addThinkingItem(messageId, {
    type: 'tool_call',
    toolName: data.toolName,
    toolStatus: 'running',
    processSteps: createProcessSteps()
  }, updateMessage);
});

eventSource.addEventListener('process', (e) => {
  const data = JSON.parse(e.data);
  updateLastThinkingItem(messageId, (item) => ({
    ...item,
    processSteps: item.processSteps?.map(step =>
      step.id === data.stepId ? { ...step, progress: data.progress, status: data.status } : step
    )
  }), updateMessage);
});

eventSource.addEventListener('complete', () => {
  eventSource.close();
  updateMessage(messageId, msg => ({ ...msg, isThinkingComplete: true }));
});
```

---

## 🔄 关键API对接点

### 1. 图片上传处理
```typescript
// 将File转为Base64
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};
```

### 2. 检索结果转换
```typescript
// 后端返回数据转换为前端格式
const transformSearchResult = (backendResult: any): SearchResult => ({
  id: backendResult.id,
  imageUrl: backendResult.image_url,
  title: backendResult.title,
  description: backendResult.description,
  relevanceScore: backendResult.similarity_score,
  rerankScore: backendResult.rerank_score,
  category: backendResult.category,
  // ... 其他字段
});
```

### 3. 错误处理
```typescript
try {
  const response = await fetch('/api/search', { method: 'POST', body: JSON.stringify(params) });
  if (!response.ok) throw new Error('检索失败');
  const data = await response.json();
  setSearchResults(data.results);
} catch (error) {
  toast.error(`检索错误: ${error.message}`);
  setIsSearching(false);
}
```

---

## 🛠 工具函数说明

### `/utils/mockData.ts`
- `generateMockResults()`: 生成模拟检索结果（后端对接后可删除）
- `PRESET_MOCK_RESULTS`: 预设模拟数据（后端对接后可删除）

### `/utils/processSimulator.ts`
- `simulateProgress()`: 模拟进度更新（后端对接后替换为真实进度）
- `simulateRetrievalProcess()`: 完整检索流程模拟（替换为真实API）

### `/utils/agentSimulator.ts`
- `simulateAgentResponse()`: 智能体响应模拟（替换为真实SSE连接）

---

## 📝 代码优化要点

### 1. 已优化内容
✅ 统一类型定义到 `/types/index.ts`
✅ 抽取公共工具函数
✅ 简化状态更新逻辑
✅ 优化模拟数据生成
✅ 代码结构清晰，便于维护

### 2. 后端对接优先级
1. **高优先级**: 检索模式的核心搜索接口
2. **中优先级**: 智能体模式的SSE流式输出
3. **低优先级**: 图片上传到云存储���化

### 3. 性能优化建议
- 图片懒加载：使用 `loading="lazy"` 属性
- 结果分页：超过20个结果时分页显示
- 缓存策略：相同查询缓存结果

---

## 🚀 快速开始后端对接

### Step 1: 测试检索接口
```bash
# 修改 App.tsx 中的 handleSearch
const handleSearch = async () => {
  const response = await fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      textQuery,
      uploadedImage,
      recallTopK,
      rerankTopK,
    })
  });
  const data = await response.json();
  setSearchResults(data.results);
};
```

### Step 2: 测试智能体接口
```bash
# 修改 AgentChat.tsx 中的 handleSendMessage
const handleSendMessage = async (text: string, image: string | null) => {
  const eventSource = new EventSource('/api/agent/chat');
  // ... SSE事件处理
};
```

---

## 📞 联系方式

如有问题，请参考：
- 类型定义: `/types/index.ts`
- 工具函数: `/utils/`
- 组件文档: 各组件文件顶部注释

**祝您联调顺利！** 🎉
