import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, ExternalLink, Tag, Image as ImageIcon } from 'lucide-react';
import { SearchResult } from './ResultCard';
import { Badge } from './ui/badge';

interface ResultDetailProps {
  result: SearchResult | null;
  onClose: () => void;
}

export function ResultDetail({ result, onClose }: ResultDetailProps) {
  if (!result) return null;

  // Safe accessors
  const score = result.score || 0;
  const tags = result.tags || [];
  const dimensions = result.dimensions || '未知';
  const format = result.format || '未知';

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-emerald-400';
    if (score >= 70) return 'text-blue-400';
    return 'text-orange-400';
  };

  // 下载图片
  const handleDownload = async () => {
    try {
      const response = await fetch(result.imageUrl);
      if (!response.ok) throw new Error('图片获取失败');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = result.title || 'image';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error('下载失败:', e);
      // 降级：直接在新窗口打开
      window.open(result.imageUrl, '_blank');
    }
  };

  // 新窗口打开图片
  const handleOpen = () => {
    window.open(result.imageUrl, '_blank');
  };

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", duration: 0.5 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-[#1E293B] border border-white/20 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <h2 className="text-white">图片详情</h2>
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto max-h-[calc(90vh-80px)]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6">
                {/* Image */}
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden bg-black/20">
                    <img
                      src={result.imageUrl}
                      alt={result.title}
                      className="w-full h-auto"
                    />
                  </div>

                  <div className="flex gap-2">
                    <button onClick={handleDownload} className="flex-1 px-4 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg flex items-center justify-center gap-2 transition-colors">
                      <Download className="w-4 h-4" />
                      <span className="text-sm text-white">下载图片</span>
                    </button>
                    <button onClick={handleOpen} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg flex items-center justify-center border border-white/10 transition-colors">
                      <ExternalLink className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                </div>

                {/* Details */}
                <div className="space-y-6">
                  {/* Title and Score */}
                  <div>
                    <h3 className="text-white mb-2">{result.title}</h3>
                    <div className="flex items-center gap-3">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-gray-400">相关度分数</span>
                          <span className={`font-semibold ${getScoreColor(score)}`}>
                            {score}%
                          </span>
                        </div>
                        <div className="h-3 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${score >= 90
                                ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                                : score >= 70
                                  ? 'bg-gradient-to-r from-blue-500 to-blue-400'
                                  : 'bg-gradient-to-r from-orange-500 to-orange-400'
                              }`}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="space-y-3">
                    <h4 className="text-gray-400">元信息</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                        <p className="text-xs text-gray-500 mb-1">尺寸</p>
                        <p className="text-white text-sm">{dimensions}</p>
                      </div>
                      <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                        <p className="text-xs text-gray-500 mb-1">格式</p>
                        <p className="text-white text-sm">{format}</p>
                      </div>
                      <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                        <p className="text-xs text-gray-500 mb-1">ID</p>
                        <p className="text-white text-sm font-mono">{result.id}</p>
                      </div>
                      <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                        <p className="text-xs text-gray-500 mb-1">匹配度</p>
                        <p className={`text-sm font-semibold ${getScoreColor(score)}`}>
                          {score >= 90 ? '优秀' : score >= 70 ? '良好' : '一般'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-gray-400 flex items-center gap-2">
                        <Tag className="w-4 h-4" />
                        匹配标签
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {tags.map((tag, i) => (
                          <Badge
                            key={i}
                            className="bg-blue-500/10 text-blue-300 border border-blue-500/20 hover:bg-blue-500/20"
                          >
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Similarity Heatmap Placeholder */}
                  <div className="space-y-3">
                    <h4 className="text-gray-400">向量相似度分析</h4>
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="grid grid-cols-5 gap-1">
                        {Array.from({ length: 25 }).map((_, i) => {
                          const intensity = Math.random();
                          return (
                            <div
                              key={i}
                              className="aspect-square rounded"
                              style={{
                                backgroundColor: `rgba(59, 130, 246, ${intensity})`,
                              }}
                            />
                          );
                        })}
                      </div>
                      <p className="text-xs text-gray-500 mt-3 text-center">
                        查询向量与图片向量的余弦相似度热力图
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
