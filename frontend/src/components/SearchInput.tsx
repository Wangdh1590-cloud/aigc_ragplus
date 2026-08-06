import React, { useState, useRef } from 'react';
import { Upload, X, Plus, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Slider } from './ui/slider';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

type SearchMode = 'text-to-image' | 'image-to-image' | 'hybrid';

interface SearchInputProps {
  searchMode: SearchMode;
  textQuery: string;
  onTextChange: (text: string) => void;
  uploadedImage: string | null;
  onImageUpload: (imageUrl: string) => void;
  onImageRemove: () => void;
  recallTopK: number;
  onRecallTopKChange: (value: number) => void;
  rerankTopK: number;
  onRerankTopKChange: (value: number) => void;
  threshold: number;
  onThresholdChange: (value: number) => void;
}

export function SearchInput({
  searchMode,
  textQuery,
  onTextChange,
  uploadedImage,
  onImageUpload,
  onImageRemove,
  recallTopK,
  onRecallTopKChange,
  rerankTopK,
  onRerankTopKChange,
  threshold,
  onThresholdChange,
}: SearchInputProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleRecallTopKInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 1;
    const clampedValue = Math.max(1, Math.min(50, value));
    onRecallTopKChange(clampedValue);
  };

  const handleRerankTopKInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 1;
    const clampedValue = Math.max(1, Math.min(Math.min(20, recallTopK), value));
    onRerankTopKChange(clampedValue);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        onImageUpload(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        onImageUpload(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const ImageUploadArea = () => (
    <div
      className={`relative border-2 border-dashed rounded-xl transition-all duration-300 ${
        isDragging
          ? 'border-blue-500 bg-blue-500/10'
          : uploadedImage
          ? 'border-emerald-500 bg-emerald-500/5'
          : 'border-white/20 bg-white/5 hover:border-white/40'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      
      {uploadedImage ? (
        <div className="relative p-4">
          <img
            src={uploadedImage}
            alt="Uploaded"
            className="w-full h-48 object-cover rounded-lg"
          />
          <button
            onClick={onImageRemove}
            className="absolute top-6 right-6 w-8 h-8 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="p-8 flex flex-col items-center justify-center cursor-pointer"
        >
          <Upload className="w-12 h-12 text-gray-400 mb-3" />
          <p className="text-gray-300 text-sm mb-1">点击上传或拖拽图片到此处</p>
          <p className="text-gray-500 text-xs">支持 JPG, PNG, WebP 格式</p>
        </div>
      )}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="max-w-4xl mx-auto px-6 py-8"
    >
      <AnimatePresence mode="wait">
        {/* Text to Image Mode */}
        {searchMode === 'text-to-image' && (
          <motion.div
            key="text-to-image"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            <div className="relative">
              <Textarea
                value={textQuery}
                onChange={(e) => onTextChange(e.target.value)}
                placeholder="请输入描述性文本，如：红色跑车在高速公路上行驶"
                className="w-full min-h-32 bg-white/5 border-white/20 text-white placeholder:text-gray-500 rounded-xl resize-none focus:border-blue-500 transition-colors"
              />
              <div className="absolute bottom-3 right-3 text-xs text-gray-500">
                {textQuery.length} / 500
              </div>
            </div>
            
            {/* Advanced Options */}
            <div className="border border-white/10 rounded-xl bg-white/5 overflow-hidden">
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full px-4 py-3 flex items-center justify-between text-gray-300 hover:bg-white/5 transition-colors"
              >
                <span className="text-sm">高级选项</span>
                {showAdvanced ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              
              <AnimatePresence>
                {showAdvanced && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="px-4 pb-4 space-y-6 border-t border-white/10"
                  >
                    {/* Recall Top-K */}
                    <div className="pt-4">
                      <div className="flex items-center gap-2 mb-3">
                        <label className="text-sm text-gray-300">
                          召回 Top-K
                        </label>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <Info className="w-3.5 h-3.5 text-gray-500" />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>向量检索阶段召回的候选图片数量</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <Slider
                          value={[recallTopK]}
                          onValueChange={(value) => onRecallTopKChange(value[0])}
                          min={1}
                          max={50}
                          step={1}
                          className="flex-1"
                        />
                        <Input
                          type="number"
                          value={recallTopK}
                          onChange={handleRecallTopKInputChange}
                          min={1}
                          max={50}
                          className="w-20 bg-white/5 border-white/20 text-white text-center"
                        />
                      </div>
                    </div>
                    
                    {/* Rerank Top-K */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <label className="text-sm text-gray-300">
                          精排 Top-K
                        </label>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <Info className="w-3.5 h-3.5 text-gray-500" />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>重排序后最终返回的结果数量</p>
                              <p className="text-xs text-gray-400 mt-1">不能大于召回 Top-K</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <Slider
                          value={[rerankTopK]}
                          onValueChange={(value) => onRerankTopKChange(value[0])}
                          min={1}
                          max={Math.min(20, recallTopK)}
                          step={1}
                          className="flex-1"
                        />
                        <Input
                          type="number"
                          value={rerankTopK}
                          onChange={handleRerankTopKInputChange}
                          min={1}
                          max={Math.min(20, recallTopK)}
                          className="w-20 bg-white/5 border-white/20 text-white text-center"
                        />
                      </div>
                      
                      {rerankTopK > recallTopK && (
                        <p className="text-xs text-orange-400 mt-2">
                          精排数量已自动调整为不超过召回数量
                        </p>
                      )}
                    </div>
                    
                    {/* Threshold */}
                    <div>
                      <label className="text-sm text-gray-300 mb-2 block">
                        相关度阈值
                      </label>
                      <Input
                        type="number"
                        value={threshold}
                        onChange={(e) => onThresholdChange(parseFloat(e.target.value))}
                        min={0}
                        max={1}
                        step={0.1}
                        className="w-full bg-white/5 border-white/20 text-white"
                      />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {/* Image to Image Mode */}
        {searchMode === 'image-to-image' && (
          <motion.div
            key="image-to-image"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            <ImageUploadArea />
            
            <Textarea
              value={textQuery}
              onChange={(e) => onTextChange(e.target.value)}
              placeholder="可选：添加图片说明或额外描述..."
              className="w-full min-h-24 bg-white/5 border-white/20 text-white placeholder:text-gray-500 rounded-xl resize-none focus:border-blue-500 transition-colors"
            />
          </motion.div>
        )}

        {/* Hybrid Mode */}
        {searchMode === 'hybrid' && (
          <motion.div
            key="hybrid"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-center">
              <div className="md:col-span-2">
                <ImageUploadArea />
              </div>
              
              <div className="flex justify-center">
                <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 flex items-center justify-center">
                  <Plus className="w-5 h-5 text-white" />
                </div>
              </div>
              
              <div className="md:col-span-2">
                <Textarea
                  value={textQuery}
                  onChange={(e) => onTextChange(e.target.value)}
                  placeholder="输入文本描述..."
                  className="w-full min-h-48 bg-white/5 border-white/20 text-white placeholder:text-gray-500 rounded-xl resize-none focus:border-blue-500 transition-colors"
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}