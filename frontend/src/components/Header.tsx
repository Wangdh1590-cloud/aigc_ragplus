import React from 'react';
import { Layers } from 'lucide-react';

interface HeaderProps {
  currentMode: 'retrieval' | 'agent';
  onModeChange: (mode: 'retrieval' | 'agent') => void;
}

export function Header({ currentMode, onModeChange }: HeaderProps) {
  return (
    <header className="h-20 border-b border-white/10 bg-[#0F172A]/80 backdrop-blur-xl">
      <div className="mx-auto h-full max-w-7xl px-6 flex items-center justify-between">
        {/* Logo and Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center">
            <Layers className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-white font-semibold">多模态RAG检索演示系统</h1>
            <p className="text-xs text-gray-400">Multimodal Retrieval Augmented Generation</p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2 bg-white/5 rounded-lg p-1">
          <button
            onClick={() => onModeChange('retrieval')}
            className={`px-4 py-2 rounded-md text-sm transition-all duration-300 ${
              currentMode === 'retrieval'
                ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            检索模式
          </button>
          <button
            onClick={() => onModeChange('agent')}
            className={`px-4 py-2 rounded-md text-sm transition-all duration-300 ${
              currentMode === 'agent'
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            智能体模式
          </button>
        </div>
      </div>
    </header>
  );
}