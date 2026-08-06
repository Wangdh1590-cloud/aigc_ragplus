import React, { useState, useRef, useEffect } from 'react';
import { User } from 'lucide-react';
import { AgentInput } from './AgentInput';
import { AgentMessage } from './AgentMessage';
import { ImageLightbox } from './ImageLightbox';
import { Message } from '../types';

interface AgentChatProps {
  recallTopK: number;
  rerankTopK: number;
}

export function AgentChat({ recallTopK, rerankTopK }: AgentChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const updateMessage = (id: string, updater: (msg: Message) => Message) => {
    setMessages((prev) => prev.map((msg) => (msg.id === id ? updater(msg) : msg)));
  };

  const handleSendMessage = async (text: string, image: string | null) => {
    if (!text && !image) return;

    // 添加用户消息
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: { text, image },
      timestamp: new Date().toLocaleTimeString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsProcessing(true);

    // 创建助手消息
    const assistantId = `assistant-${Date.now()}`;
    const assistantMessage: Message = {
      id: assistantId,
      role: 'assistant',
      content: {},
      timestamp: new Date().toLocaleTimeString(),
      isStreaming: true,
    };

    setMessages((prev) => [...prev, assistantMessage]);

    // 连接真实后端 SSE (改为 POST + fetch stream 以支持大图片)
    const query = text || "查看图片";

    try {
      const response = await fetch('/api/agent/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: query,
          image: image
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const part of parts) {
          const lines = part.split('\n');
          let eventType = '';
          let eventData = '';

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              eventType = line.substring(7).trim();
            } else if (line.startsWith('data: ')) {
              eventData = line.substring(6).trim();
            }
          }

          if (eventType && eventData) {
            const data = JSON.parse(eventData);

            // Dispatch logic
            if (eventType === 'thinking') {
              updateMessage(assistantId, (msg) => ({
                ...msg,
                content: {
                  ...msg.content,
                  thinking: [
                    ...(msg.content.thinking || []),
                    { type: 'text', content: data.content, timestamp: data.timestamp }
                  ]
                }
              }));
            } else if (eventType === 'tool_call') {
              updateMessage(assistantId, (msg) => ({
                ...msg,
                content: {
                  ...msg.content,
                  thinking: [
                    ...(msg.content.thinking || []),
                    {
                      type: 'tool_call',
                      toolName: data.toolName,
                      timestamp: data.timestamp,
                      toolStatus: 'running',
                      processSteps: [],
                      content: `调用工具: ${data.toolName}`
                    }
                  ]
                }
              }));
            } else if (eventType === 'process') {
              updateMessage(assistantId, (msg) => {
                const thinking = [...(msg.content.thinking || [])];
                const lastThinking = thinking[thinking.length - 1];
                if (lastThinking && lastThinking.type === 'tool_call') {
                  const stepExists = lastThinking.processSteps?.some(s => s.id === data.stepId);
                  if (!stepExists && lastThinking.processSteps) {
                    lastThinking.processSteps.push({
                      id: data.stepId,
                      name: '检索中...',
                      progress: data.progress,
                      status: data.status
                    });
                  } else if (lastThinking.processSteps) {
                    lastThinking.processSteps = lastThinking.processSteps.map(s =>
                      s.id === data.stepId ? { ...s, progress: data.progress, status: data.status } : s
                    );
                  }

                  // FIX: Update parent toolStatus when process is completed
                  if (data.status === 'completed') {
                    lastThinking.toolStatus = 'completed';
                  }
                }
                return { ...msg, content: { ...msg.content, thinking } };
              });
            } else if (eventType === 'results') {
              updateMessage(assistantId, (msg) => ({
                ...msg,
                content: {
                  ...msg.content,
                  results: data.results
                }
              }));
            } else if (eventType === 'summary') {
              updateMessage(assistantId, (msg) => ({
                ...msg,
                content: {
                  ...msg.content,
                  summary: data.content
                },
                isThinkingComplete: data.done
              }));
            } else if (eventType === 'complete') {
              updateMessage(assistantId, (msg) => ({
                ...msg,
                isStreaming: false
              }));
              setIsProcessing(false);
            }
          }
        }
      }
    } catch (e) {
      console.error("Chat Error:", e);
      updateMessage(assistantId, (msg) => ({
        ...msg,
        content: {
          ...msg.content,
          summary: '抱歉，发生了错误。请稍后再试。'
        },
        isStreaming: false
      }));
      setIsProcessing(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)]">
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-6 py-8 pb-32">
        <div className="max-w-4xl mx-auto space-y-6">
          {messages.length === 0 && (
            <div className="text-center py-20">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-blue-500 flex items-center justify-center">
                <User className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-white text-lg mb-2">开始对话</h3>
              <p className="text-gray-400 text-sm">
                发送消息或上传图片，智能体会自动为您检索相关内容
              </p>
            </div>
          )}

          {messages.map((message) => (
            <div key={message.id}>
              {message.role === 'user' ? (
                <div className="flex gap-3 items-start justify-end">
                  <div className="bg-gradient-to-r from-blue-500 to-emerald-500 rounded-2xl px-4 py-3 max-w-2xl">
                    {message.content.text && (
                      <p className="text-white text-sm whitespace-pre-wrap">
                        {message.content.text}
                      </p>
                    )}
                    {message.content.image && (
                      <img
                        src={message.content.image}
                        alt="User upload"
                        onClick={() => setLightboxImage(message.content.image!)}
                        className="mt-2 max-w-xs rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                      />
                    )}
                  </div>
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-white" />
                  </div>
                </div>
              ) : (
                <AgentMessage
                  thinking={message.content.thinking}
                  results={message.content.results}
                  summary={message.content.summary}
                  isStreaming={message.isStreaming}
                  isThinkingComplete={message.isThinkingComplete}
                />
              )}
            </div>
          ))}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <AgentInput onSendMessage={handleSendMessage} isLoading={isProcessing} />

      {/* Image Lightbox */}
      <ImageLightbox
        imageUrl={lightboxImage || ''}
        isOpen={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
