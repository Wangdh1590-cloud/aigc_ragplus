import React from 'react';
import { motion } from 'motion/react';
import { Star, Eye, Award } from 'lucide-react';
import { Badge } from './ui/badge';
import { SearchResult } from '../types';

export type { SearchResult };

interface ResultCardProps {
  result: SearchResult;
  index: number;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onClick: (result: SearchResult) => void;
}

export function ResultCard({ result, index, isSelected, onSelect, onClick }: ResultCardProps) {
  const score = result.score || 0;
  const tags = result.tags || [];

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'from-emerald-500 to-emerald-400';
    if (score >= 70) return 'from-blue-500 to-blue-400';
    return 'from-orange-500 to-orange-400';
  };

  const getScoreBgColor = (score: number) => {
    if (score >= 90) return 'bg-emerald-500/10 border-emerald-500';
    if (score >= 70) return 'bg-blue-500/10 border-blue-500';
    return 'bg-orange-500/10 border-orange-500';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.4 }}
      className="group relative"
    >
      <div className="relative bg-white/5 border border-white/10 rounded-xl overflow-hidden backdrop-blur-sm hover:bg-white/10 hover:border-white/20 hover:shadow-2xl hover:shadow-blue-500/20 transition-all duration-300 hover:-translate-y-1">
        {/* Selection Checkbox */}
        <div className="absolute top-3 left-3 z-10">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSelect(result.id);
            }}
            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${isSelected
                ? 'bg-blue-500 border-blue-500'
                : 'bg-black/40 border-white/40 opacity-0 group-hover:opacity-100'
              }`}
          >
            {isSelected && <Award className="w-4 h-4 text-white" />}
          </button>
        </div>

        {/* Image */}
        <div
          className="relative h-52 overflow-hidden cursor-pointer"
          onClick={() => onClick(result)}
        >
          <img
            src={result.imageUrl}
            alt={result.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
          />

          {/* Score Badge - Prominent Display */}
          <div className="absolute top-3 right-3">
            <div className={`${getScoreBgColor(score)} border-2 rounded-full px-3 py-1.5 backdrop-blur-sm`}>
              <span className={`bg-gradient-to-r ${getScoreColor(score)} bg-clip-text text-transparent font-semibold`}>
                {score}%
              </span>
            </div>
          </div>
        </div>

        {/* Info Section */}
        <div className="p-4 space-y-3">
          <div>
            <h4 className="text-white mb-1 truncate">{result.title}</h4>
            <p className="text-xs text-gray-500">{result.dimensions} • {result.format}</p>
          </div>

          {/* Circular Progress */}
          <div className="flex items-center gap-3">
            <svg className="w-16 h-16 -rotate-90 flex-shrink-0">
              <circle
                cx="32"
                cy="32"
                r="28"
                stroke="currentColor"
                strokeWidth="4"
                fill="none"
                className="text-white/10"
              />
              <motion.circle
                cx="32"
                cy="32"
                r="28"
                stroke="url(#gradient)"
                strokeWidth="4"
                fill="none"
                strokeLinecap="round"
                initial={{ strokeDashoffset: 176 }}
                animate={{ strokeDashoffset: 176 - (176 * score) / 100 }}
                transition={{ delay: index * 0.1 + 0.3, duration: 1, ease: "easeOut" }}
                style={{
                  strokeDasharray: 176,
                }}
              />
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" className={score >= 90 ? 'text-emerald-500' : score >= 70 ? 'text-blue-500' : 'text-orange-500'} stopColor="currentColor" />
                  <stop offset="100%" className={score >= 90 ? 'text-emerald-400' : score >= 70 ? 'text-blue-400' : 'text-orange-400'} stopColor="currentColor" />
                </linearGradient>
              </defs>
            </svg>

            <div className="flex-1">
              <div className="flex justify-between items-center mb-2">
                <p className="text-xs text-gray-400">相关度分数</p>
                <span className={`text-xs font-semibold bg-gradient-to-r ${getScoreColor(score)} bg-clip-text text-transparent`}>
                  {score}%
                </span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${score}%` }}
                  transition={{ delay: index * 0.1 + 0.3, duration: 1, ease: "easeOut" }}
                  className={`h-full bg-gradient-to-r ${getScoreColor(score)}`}
                />
              </div>
            </div>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex items-start gap-2">
              <Star className="w-3.5 h-3.5 text-gray-500 mt-1 flex-shrink-0" />
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag, i) => (
                  <Badge
                    key={i}
                    variant="secondary"
                    className="bg-blue-500/10 text-blue-300 border-blue-500/20 hover:bg-blue-500/20 text-xs"
                  >
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}