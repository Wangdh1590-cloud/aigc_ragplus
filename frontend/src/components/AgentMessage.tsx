import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, ChevronUp, Brain, Wrench, Award, Loader2, Check } from 'lucide-react';
import { ImageLightbox } from './ImageLightbox';
import { SearchResult, ThinkingItem, ProcessStep } from '../types';

interface AgentMessageProps {
  thinking?: ThinkingItem[];
  results?: SearchResult[];
  summary?: string;
  isStreaming?: boolean;
  isThinkingComplete?: boolean;
}

export function AgentMessage({
  thinking = [],
  results = [],
  summary = '',
  isStreaming = false,
  isThinkingComplete = false,
}: AgentMessageProps) {
  const [isThinkingExpanded, setIsThinkingExpanded] = useState(true);
  const [displayedText, setDisplayedText] = useState('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Check if thinking process is still running
  const isThinkingRunning = !isThinkingComplete && thinking.length > 0;

  // Typewriter effect for summary
  useEffect(() => {
    if (!isStreaming || !summary) {
      setDisplayedText(summary);
      return;
    }

    let index = 0;
    const interval = setInterval(() => {
      if (index < summary.length) {
        setDisplayedText(summary.slice(0, index + 1));
        index++;
      } else {
        clearInterval(interval);
      }
    }, 20);

    return () => clearInterval(interval);
  }, [summary, isStreaming]);

  const topResults = results.slice(0, 3);

  return (
    <div className="flex gap-3 items-start">
      {/* Avatar */}
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-blue-500 flex items-center justify-center flex-shrink-0">
        <Brain className="w-5 h-5 text-white" />
      </div>

      {/* Message Content */}
      <div className="flex-1 space-y-4">
        {/* Unified Thinking Process */}
        {thinking.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 border border-white/10 rounded-xl overflow-hidden"
          >
            <button
              onClick={() => setIsThinkingExpanded(!isThinkingExpanded)}
              className="w-full px-4 py-3 flex items-center justify-between hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-purple-400" />
                <span className="text-sm text-gray-300">思考过程</span>
              </div>
              <div className="flex items-center gap-2">
                {isThinkingRunning && !isThinkingExpanded && (
                  <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                )}
                {isThinkingExpanded ? (
                  <ChevronUp className="w-4 h-4 text-gray-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400" />
                )}
              </div>
            </button>

            <AnimatePresence>
              {isThinkingExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="px-4 pb-3 space-y-2 border-t border-white/10"
                >
                  {thinking.map((item, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      {item.type === 'text' && (
                        <div className="text-sm text-gray-400 flex items-start gap-2">
                          <span className="text-purple-400 flex-shrink-0 mt-0.5">└</span>
                          <span className="flex items-start gap-1.5">
                            <span className="flex-shrink-0">💬</span>
                            <span>{item.content}</span>
                          </span>
                        </div>
                      )}

                      {item.type === 'tool_call' && (
                        <div className="ml-3 mt-2 space-y-2">
                          {/* Tool Call Header */}
                          <div className="text-sm flex items-start gap-2">
                            <Wrench className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-orange-300">调用工具: {item.toolName}</span>
                                {item.toolStatus === 'running' && (
                                  <Loader2 className="w-3 h-3 text-yellow-400 animate-spin" />
                                )}
                                {item.toolStatus === 'completed' && (
                                  <Check className="w-3 h-3 text-emerald-500" />
                                )}
                              </div>
                              {item.timestamp && (
                                <div className="text-xs text-gray-500 mt-0.5">
                                  {item.timestamp}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Process Steps (Nested) */}
                          {item.processSteps && item.processSteps.length > 0 && (
                            <div className="ml-6 space-y-2">
                              <div className="text-xs text-gray-400 flex items-center gap-1.5">
                                <span>📋</span>
                                <span>检索流程:</span>
                              </div>
                              {item.processSteps.map((step, stepIndex) => (
                                <div key={step.id} className="ml-4 space-y-1">
                                  <div className="flex items-center gap-2 text-xs">
                                    <span className="text-gray-400">
                                      {stepIndex + 1}. {step.name}
                                    </span>
                                    {/* Inline Progress Bar */}
                                    <div className="flex items-center gap-1.5 flex-1">
                                      <div className="h-1.5 flex-1 max-w-[120px] bg-white/10 rounded-full overflow-hidden">
                                        <motion.div
                                          initial={{ width: 0 }}
                                          animate={{ width: `${step.progress}%` }}
                                          transition={{ duration: 0.5 }}
                                          className={`h-full rounded-full ${step.status === 'completed'
                                              ? 'bg-emerald-500'
                                              : step.status === 'processing'
                                                ? 'bg-blue-500'
                                                : 'bg-gray-600'
                                            }`}
                                        />
                                      </div>
                                      <span
                                        className={`text-xs ${step.status === 'completed'
                                            ? 'text-emerald-400'
                                            : step.status === 'processing'
                                              ? 'text-yellow-400'
                                              : 'text-gray-500'
                                          }`}
                                      >
                                        {step.progress}%
                                      </span>
                                      <span className="text-xs">
                                        {step.status === 'completed'
                                          ? `✓ ${step.duration || ''}`
                                          : step.status === 'processing'
                                            ? '⏳'
                                            : '⏸'}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {item.type === 'tool_result' && (
                        <div className="text-sm text-gray-400 flex items-start gap-2 ml-3">
                          <span className="text-emerald-400 flex-shrink-0 mt-0.5">└</span>
                          <span className="flex items-start gap-1.5">
                            <span className="flex-shrink-0">✅</span>
                            <span>{item.content}</span>
                          </span>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Results Display */}
        {results.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white/5 border border-white/10 rounded-xl p-4"
          >
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-4 h-4 text-yellow-400" />
              <span className="text-sm text-gray-300">
                为您找到 {results.length} 张相关图片
              </span>
            </div>

            {/* Thumbnail Grid */}
            <div className="grid grid-cols-6 gap-2 mb-4">
              {results.map((result, index) => (
                <motion.div
                  key={result.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: index * 0.05 }}
                  className="relative aspect-square rounded-lg overflow-hidden cursor-pointer group border-2 border-white/10 hover:border-blue-500 transition-colors"
                  onClick={() => setLightboxImage(result.imageUrl)}
                >
                  <img
                    src={result.imageUrl}
                    alt={result.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white text-xs">
                      #{index + 1}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Top 3 Details */}
            <div className="space-y-3">
              <div className="text-xs text-gray-400 mb-2">Top 3 最相关:</div>
              {topResults.map((result, index) => (
                <motion.div
                  key={result.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="flex gap-3 p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer border border-white/10"
                  onClick={() => setLightboxImage(result.imageUrl)}
                >
                  {/* Medal */}
                  <div className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold">
                    {index === 0 && <span className="text-yellow-400">🥇</span>}
                    {index === 1 && <span className="text-gray-300">🥈</span>}
                    {index === 2 && <span className="text-orange-400">🥉</span>}
                  </div>

                  {/* Thumbnail */}
                  <img
                    src={result.imageUrl}
                    alt={result.title}
                    className="w-16 h-16 rounded-lg object-cover border border-white/20"
                  />

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="text-sm text-white truncate">
                        {result.title}
                      </h4>
                      <span className="text-xs text-emerald-400 flex-shrink-0">
                        ⭐ {(result.relevanceScore || 0).toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 line-clamp-2">
                      {result.description}
                    </p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                      <span>重排: {(result.rerankScore || 0).toFixed(2)}</span>
                      <span>📁 {result.category}</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            <p className="text-xs text-gray-500 text-center mt-3">
              💡 点击图片查看大图
            </p>
          </motion.div>
        )}

        {/* Summary */}
        {summary && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-blue-500/10 to-emerald-500/10 border border-blue-500/20 rounded-xl p-4"
          >
            <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">
              {displayedText}
              {isStreaming && displayedText.length < summary.length && (
                <span className="inline-block w-1 h-4 bg-blue-400 ml-1 animate-pulse" />
              )}
            </p>
          </motion.div>
        )}
      </div>

      {/* Image Lightbox */}
      <ImageLightbox
        imageUrl={lightboxImage || ''}
        isOpen={!!lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}