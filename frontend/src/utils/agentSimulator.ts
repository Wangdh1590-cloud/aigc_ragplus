import { ThinkingItem, ProcessStep, SearchResult, Message } from '../types';
import { delay } from './processSimulator';
import { generateMockResults } from './mockData';

// 更新消息的辅助函数类型
type MessageUpdater = (id: string, updater: (msg: Message) => Message) => void;

// 添加思考项
export function addThinkingItem(
  messageId: string,
  item: ThinkingItem,
  updateMessage: MessageUpdater
) {
  updateMessage(messageId, (msg) => ({
    ...msg,
    content: {
      ...msg.content,
      thinking: [...(msg.content.thinking || []), item],
    },
  }));
}

// 更新最后一个思考项
export function updateLastThinkingItem(
  messageId: string,
  updater: (item: ThinkingItem) => ThinkingItem,
  updateMessage: MessageUpdater
) {
  updateMessage(messageId, (msg) => {
    const thinking = msg.content.thinking || [];
    const lastIndex = thinking.length - 1;
    return {
      ...msg,
      content: {
        ...msg.content,
        thinking: thinking.map((item, i) => (i === lastIndex ? updater(item) : item)),
      },
    };
  });
}

// 初始化流程步骤
function createProcessSteps(): ProcessStep[] {
  return [
    { id: '1', name: 'Embedding生成', status: 'processing', progress: 0 },
    { id: '2', name: '向量相似度计算', status: 'pending', progress: 0 },
    { id: '3', name: '重排序', status: 'pending', progress: 0 },
  ];
}

// 模拟单个步骤的进度
async function simulateStepProgress(
  messageId: string,
  stepId: string,
  stepConfig: { increment: number; delay: number; duration: string },
  updateMessage: MessageUpdater
) {
  const { increment, delay: delayMs, duration } = stepConfig;

  for (let progress = 0; progress <= 100; progress += increment) {
    await delay(delayMs);
    updateLastThinkingItem(
      messageId,
      (item) => ({
        ...item,
        processSteps: item.processSteps?.map((step) =>
          step.id === stepId
            ? {
                ...step,
                progress,
                status: progress === 100 ? 'completed' : 'processing',
                duration: progress === 100 ? duration : undefined,
              }
            : step
        ),
      }),
      updateMessage
    );
  }
}

// 开始下一个步骤
function startNextStep(
  messageId: string,
  nextStepId: string,
  updateMessage: MessageUpdater
) {
  updateLastThinkingItem(
    messageId,
    (item) => ({
      ...item,
      processSteps: item.processSteps?.map((step) =>
        step.id === nextStepId ? { ...step, status: 'processing' } : step
      ),
    }),
    updateMessage
  );
}

// 完整的智能体响应模拟
export async function simulateAgentResponse(
  userText: string,
  userImage: string | null,
  recallTopK: number,
  rerankTopK: number,
  messageId: string,
  updateMessage: MessageUpdater
) {
  // Step 1: 初始思考
  const initialThinking: ThinkingItem[] = [
    { type: 'text', content: `分析用户输入：${userText ? `"${userText}"` : '图片查询'}` },
    {
      type: 'text',
      content: userImage
        ? '检测到用户上传了图片，将进行多模态检索'
        : '纯文本查询，将转换为向量表示',
    },
    {
      type: 'text',
      content: `准备调用多模态检索工具，参数：召回Top-K=${recallTopK}, 精排Top-K=${rerankTopK}`,
    },
  ];

  updateMessage(messageId, (msg) => ({
    ...msg,
    content: { ...msg.content, thinking: initialThinking },
  }));

  await delay(800);

  // Step 2: 添加工具调用
  addThinkingItem(
    messageId,
    {
      type: 'tool_call',
      content: '',
      toolName: 'multimodal_retrieval',
      toolStatus: 'running',
      timestamp: new Date().toLocaleTimeString(),
      processSteps: createProcessSteps(),
    },
    updateMessage
  );

  // Step 3-5: 模拟三个检索步骤
  const stepConfigs = [
    { id: '1', increment: 20, delay: 200, duration: '(0.8s)' },
    { id: '2', increment: 25, delay: 150, duration: '(1.2s)' },
    { id: '3', increment: 33, delay: 100, duration: '(0.6s)' },
  ];

  for (let i = 0; i < stepConfigs.length; i++) {
    const config = stepConfigs[i];
    await simulateStepProgress(messageId, config.id, config, updateMessage);

    if (i < stepConfigs.length - 1) {
      startNextStep(messageId, stepConfigs[i + 1].id, updateMessage);
    }
  }

  // Step 6: 完成工具调用（隐藏进度条）
  updateLastThinkingItem(
    messageId,
    (item) => ({
      ...item,
      toolStatus: 'completed',
      processSteps: [],
    }),
    updateMessage
  );

  // Step 7: 添加工具结果
  addThinkingItem(
    messageId,
    {
      type: 'tool_result',
      content: `工具调用完成，成功检索到 ${rerankTopK} 张图片`,
    },
    updateMessage
  );

  await delay(500);

  // Step 8: 添加检索结果
  const mockResults = generateMockResults(rerankTopK, userText);
  updateMessage(messageId, (msg) => ({
    ...msg,
    content: {
      ...msg.content,
      results: mockResults,
    },
  }));

  await delay(300);

  // Step 9: 添加总结（流式输出）
  const summary = `根据您的查询${userText ? `"${userText}"` : ''}${
    userImage ? '和上传的图片' : ''
  }，我已经为您找到了 ${rerankTopK} 张最相关的图片。\n\n这些图片是通过以下步骤筛选出来的：\n1. 首先从图库中召回了 ${recallTopK} 张候选图片\n2. 然后使用重排序模型精选出 Top ${rerankTopK} 张最相关的结果\n\n您可以点击图片查看大图，或继续提出新的检索需求。`;

  updateMessage(messageId, (msg) => ({
    ...msg,
    content: { ...msg.content, summary },
    isStreaming: true,
  }));

  // Step 10: 完成流式输出
  await delay(summary.length * 20 + 500);
  updateMessage(messageId, (msg) => ({
    ...msg,
    isStreaming: false,
    isThinkingComplete: true,
  }));
}
