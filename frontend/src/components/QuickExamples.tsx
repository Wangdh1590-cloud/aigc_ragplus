import React from 'react';
import { motion } from 'motion/react';
import { Sparkles, FileText, Image, Layers } from 'lucide-react';

interface QuickExample {
  id: string;
  label: string;
  query: string;
  icon: React.ElementType;
}

interface QuickExamplesProps {
  onSelectExample: (example: QuickExample) => void;
}

export function QuickExamples({ onSelectExample }: QuickExamplesProps) {
  const examples: QuickExample[] = [
    {
      id: '1',
      label: '日落海滩场景',
      query: '美丽的日落海滩，橙色的天空，波浪拍打沙滩',
      icon: FileText,
    },
    {
      id: '2',
      label: '现代建筑',
      query: '现代玻璃幕墙建筑，几何线条，都市风格',
      icon: FileText,
    },
    {
      id: '3',
      label: '自然风光',
      query: '雪山、湖泊、森林、自然风景',
      icon: FileText,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-6 mb-8">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="w-5 h-5 text-yellow-400" />
        <h3 className="text-white">快速示例</h3>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {examples.map((example, index) => {
          const Icon = example.icon;
          return (
            <motion.button
              key={example.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => onSelectExample(example)}
              className="group bg-white/5 hover:bg-white/10 border border-white/10 hover:border-blue-500/50 rounded-xl p-4 text-left transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/20"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-white mb-1 group-hover:text-blue-300 transition-colors">
                    {example.label}
                  </h4>
                  <p className="text-xs text-gray-400 line-clamp-2">{example.query}</p>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}