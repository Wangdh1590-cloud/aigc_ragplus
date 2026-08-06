// 统一的类型定义

export interface ProcessStep {
  id: string;
  name: string;
  status: 'pending' | 'processing' | 'completed';
  progress: number;
  duration?: string;
}

export interface SearchResult {
  id: string;
  imageUrl: string;
  title: string;
  description?: string;
  score?: number;
  relevanceScore?: number;
  rerankScore?: number;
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

export interface ThinkingItem {
  type: 'text' | 'tool_call' | 'tool_result';
  content: string;
  toolName?: string;
  toolStatus?: 'running' | 'completed';
  timestamp?: string;
  processSteps?: ProcessStep[];
}

export interface Message {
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

export type SearchMode = '文搜图' | '图搜图' | '混合搜索';
