import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, BarChart3 } from 'lucide-react';
import { SearchResult } from './ResultCard';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface ComparisonPanelProps {
  selectedResults: SearchResult[];
  onClose: () => void;
}

export function ComparisonPanel({ selectedResults, onClose }: ComparisonPanelProps) {
  if (selectedResults.length === 0) return null;

  const chartData = selectedResults.map((result) => ({
    name: result.title.substring(0, 10) + '...',
    score: result.score,
  }));

  const getColor = (score: number) => {
    if (score >= 90) return '#10B981';
    if (score >= 70) return '#3B82F6';
    return '#F59E0B';
  };

  return (
    <AnimatePresence>
      {selectedResults.length > 0 && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="fixed bottom-0 left-0 right-0 bg-[#1E293B] border-t border-white/20 z-40 shadow-2xl"
        >
          <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <BarChart3 className="w-6 h-6 text-blue-400" />
                <div>
                  <h3 className="text-white">结果对比分析</h3>
                  <p className="text-sm text-gray-400">已选择 {selectedResults.length} 个结果</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Content */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Images Grid */}
              <div className="grid grid-cols-3 gap-3">
                {selectedResults.map((result) => (
                  <div key={result.id} className="relative group">
                    <div className="relative rounded-lg overflow-hidden border border-white/20">
                      <img
                        src={result.imageUrl}
                        alt={result.title}
                        className="w-full h-32 object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="absolute bottom-2 left-2 right-2">
                          <p className="text-white text-xs truncate">{result.title}</p>
                          <p className="text-blue-300 text-xs">{result.score}%</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Score Chart */}
              <div>
                <h4 className="text-gray-400 mb-4">相关度分数对比</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis 
                      dataKey="name" 
                      stroke="#9CA3AF"
                      style={{ fontSize: '12px' }}
                    />
                    <YAxis 
                      stroke="#9CA3AF"
                      style={{ fontSize: '12px' }}
                      domain={[0, 100]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1E293B',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: '8px',
                        color: '#fff'
                      }}
                    />
                    <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getColor(entry.score)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-4 gap-4 mt-6">
              <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                <p className="text-xs text-gray-400 mb-1">平均分数</p>
                <p className="text-white">
                  {(selectedResults.reduce((acc, r) => acc + r.score, 0) / selectedResults.length).toFixed(1)}%
                </p>
              </div>
              <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                <p className="text-xs text-gray-400 mb-1">最高分数</p>
                <p className="text-emerald-400">
                  {Math.max(...selectedResults.map((r) => r.score))}%
                </p>
              </div>
              <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                <p className="text-xs text-gray-400 mb-1">最低分数</p>
                <p className="text-orange-400">
                  {Math.min(...selectedResults.map((r) => r.score))}%
                </p>
              </div>
              <div className="bg-white/5 rounded-lg p-3 border border-white/10">
                <p className="text-xs text-gray-400 mb-1">分数范围</p>
                <p className="text-blue-400">
                  {Math.max(...selectedResults.map((r) => r.score)) - Math.min(...selectedResults.map((r) => r.score))}%
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
