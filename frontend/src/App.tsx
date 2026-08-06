import React, { useState, useEffect } from 'react';
import { Search, Loader2, Database, Clock, BarChart2 } from 'lucide-react';
import { toast, Toaster } from 'sonner@2.0.3';
import { Header } from './components/Header';
import { UnifiedSearchInput } from './components/UnifiedSearchInput';
import { ProcessVisualization } from './components/ProcessVisualization';
import { ResultCard } from './components/ResultCard';
import { ResultDetail } from './components/ResultDetail';
import { ComparisonPanel } from './components/ComparisonPanel';
import { QuickExamples } from './components/QuickExamples';
import { AgentChat } from './components/AgentChat';
import { Button } from './components/ui/button';
import { Switch } from './components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './components/ui/tooltip';
import { ProcessStep, SearchResult, SearchMode } from './types';
import { PRESET_MOCK_RESULTS } from './utils/mockData';
import { simulateRetrievalProcess } from './utils/processSimulator';

export default function App() {
  const [currentMode, setCurrentMode] = useState<'retrieval' | 'agent'>('retrieval');
  const [textQuery, setTextQuery] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showProcess, setShowProcess] = useState(false);
  const [processSteps, setProcessSteps] = useState<ProcessStep[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<SearchResult | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedResults, setSelectedResults] = useState<Set<string>>(new Set());
  const [searchTime, setSearchTime] = useState<number | null>(null);
  const [recallTopK, setRecallTopK] = useState(30);
  const [rerankTopK, setRerankTopK] = useState(6);
  const [threshold, setThreshold] = useState(0.5);

  // Auto-adjust rerankTopK if it exceeds recallTopK
  useEffect(() => {
    if (rerankTopK > recallTopK) {
      setRerankTopK(Math.min(rerankTopK, recallTopK));
    }
  }, [recallTopK, rerankTopK]);

  // Determine search mode based on input
  const getSearchMode = (): SearchMode | null => {
    if (textQuery.trim() && uploadedImage) return '混合搜索';
    if (uploadedImage) return '图搜图';
    if (textQuery.trim()) return '文搜图';
    return null;
  };

  const handleSearch = async () => {
    // Validation
    const searchMode = getSearchMode();
    if (!searchMode) {
      toast.error('请输入搜索文本或上传图片');
      return;
    }

    setIsSearching(true);
    setShowProcess(true);
    setSearchResults([]);
    setSelectedResults(new Set());

    // Initialize process steps
    const steps: ProcessStep[] = [
      { id: '1', name: '查询 Embedding 生成', status: 'processing', progress: 0 },
      { id: '2', name: `向量相似度计算 (召回 Top-${recallTopK})`, status: 'pending', progress: 0 },
      { id: '3', name: `结果重排序 (精排 Top-${rerankTopK})`, status: 'pending', progress: 0 },
    ];
    setProcessSteps(steps);

    const startTime = Date.now();

    try {
      // 调用真实后端 API
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          textQuery: textQuery,
          uploadedImage: uploadedImage,
          searchMode: searchMode,
          recallTopK: recallTopK,
          rerankTopK: rerankTopK,
          threshold: threshold,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: '未知错误' }));
        throw new Error(errorData.detail || `HTTP ${response.status}`);
      }

      const data = await response.json();
      const endTime = Date.now();

      // 更新进度状态为完成
      setProcessSteps(prev => prev.map(step => ({ ...step, status: 'completed' as const, progress: 100 })));
      setSearchTime((endTime - startTime) / 1000);
      setSearchResults(data.results || []);
      toast.success(`检索完成！找到 ${data.results?.length || 0} 个相关结果`);

    } catch (error: any) {
      console.error('Search error:', error);
      toast.error(`检索失败: ${error.message}`);
      setProcessSteps(prev => prev.map(step => ({ ...step, status: 'pending' as const, progress: 0 })));
    } finally {
      setIsSearching(false);
    }
  };

  const handleResultSelect = (id: string) => {
    setSelectedResults((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleExampleSelect = (example: any) => {
    setTextQuery(example.query);
    toast.info('已加载示例查询');
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        handleSearch();
      }
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        document.querySelector('textarea')?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [textQuery, uploadedImage]);

  const comparedResults = searchResults.filter((r) => selectedResults.has(r.id));

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-[#0F172A] text-white">
        <Toaster position="top-right" theme="dark" />

        <Header currentMode={currentMode} onModeChange={setCurrentMode} />

        {currentMode === 'retrieval' ? (
          <main className="pb-24">
            {/* Search Input Area */}
            <UnifiedSearchInput
              textQuery={textQuery}
              onTextChange={setTextQuery}
              uploadedImage={uploadedImage}
              onImageUpload={setUploadedImage}
              onImageRemove={() => setUploadedImage(null)}
              recallTopK={recallTopK}
              onRecallTopKChange={setRecallTopK}
              rerankTopK={rerankTopK}
              onRerankTopKChange={setRerankTopK}
              threshold={threshold}
              onThresholdChange={setThreshold}
            />

            {/* Search Button */}
            <div className="max-w-4xl mx-auto px-6 mb-8">
              <Button
                onClick={handleSearch}
                disabled={isSearching}
                className="w-full h-14 bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 text-white font-semibold rounded-xl shadow-lg shadow-blue-500/30 transition-all duration-300 hover:shadow-xl hover:shadow-blue-500/50"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    检索中...
                  </>
                ) : (
                  <>
                    <Search className="w-5 h-5 mr-2" />
                    开始检索
                    <span className="ml-2 text-xs text-white/70">(⌘+Enter)</span>
                  </>
                )}
              </Button>
            </div>

            {/* Quick Examples - Show when no results */}
            {searchResults.length === 0 && !isSearching && (
              <QuickExamples onSelectExample={handleExampleSelect} />
            )}

            {/* Knowledge Base Status */}
            {searchResults.length > 0 && (
              <div className="max-w-7xl mx-auto px-6 mb-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2 bg-white/5 px-4 py-2 rounded-lg border border-white/10">
                      <Database className="w-4 h-4 text-emerald-400" />
                      <Tooltip>
                        <TooltipTrigger>
                          <span className="text-sm text-gray-300">已索引 10,000+ 图片</span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>知识库中包含超过 10,000 张已向量化的图片</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>

                    {searchTime && (
                      <div className="flex items-center gap-2 bg-white/5 px-4 py-2 rounded-lg border border-white/10">
                        <Clock className="w-4 h-4 text-blue-400" />
                        <span className="text-sm text-gray-300">
                          检索耗时: {searchTime.toFixed(2)}s
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-400">对比模式</span>
                    <Switch
                      checked={compareMode}
                      onCheckedChange={setCompareMode}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Process Visualization */}
            <ProcessVisualization isVisible={showProcess} steps={processSteps} />

            {/* Results Grid */}
            {searchResults.length > 0 && (
              <div className="max-w-7xl mx-auto px-6">
                <div className="mb-6">
                  <h3 className="text-white flex items-center gap-2">
                    <BarChart2 className="w-5 h-5 text-blue-400" />
                    检索结果
                    <span className="text-gray-400 text-sm">({searchResults.length} 个结果)</span>
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {searchResults.map((result, index) => (
                    <ResultCard
                      key={result.id}
                      result={result}
                      index={index}
                      isSelected={selectedResults.has(result.id)}
                      onSelect={compareMode ? handleResultSelect : () => { }}
                      onClick={setSelectedDetail}
                    />
                  ))}
                </div>
              </div>
            )}
          </main>
        ) : (
          <AgentChat recallTopK={recallTopK} rerankTopK={rerankTopK} />
        )}

        {/* Result Detail Modal */}
        <ResultDetail result={selectedDetail} onClose={() => setSelectedDetail(null)} />

        {/* Comparison Panel */}
        {compareMode && (
          <ComparisonPanel
            selectedResults={comparedResults}
            onClose={() => setSelectedResults(new Set())}
          />
        )}
      </div>
    </TooltipProvider>
  );
}
