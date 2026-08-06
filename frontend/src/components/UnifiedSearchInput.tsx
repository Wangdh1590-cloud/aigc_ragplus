import React, { useState, useRef } from 'react';
import { Image as ImageIcon, X, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Slider } from './ui/slider';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './ui/tooltip';

interface UnifiedSearchInputProps {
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

export function UnifiedSearchInput({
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
}: UnifiedSearchInputProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    if (file && file.type.startsWith('image/')) {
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

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="max-w-4xl mx-auto px-6 py-8"
    >
      <div className="space-y-4">
        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Text Input with Drag & Drop */}
        <div
          className={`relative border-2 rounded-xl transition-all duration-300 ${
            isDragging
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-white/20 bg-white/5'
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <Textarea
            value={textQuery}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="请输入描述性文本，如：红色跑车在高速公路上行驶&#10;&#10;💡 提示：您也可以拖拽图片到此处上传"
            className="w-full min-h-32 bg-transparent border-0 text-white placeholder:text-gray-500 resize-none focus:ring-0 focus:outline-none pt-4 px-4"
          />
          
          {/* Character count */}
          <div className="absolute top-3 right-3 text-xs text-gray-500">
            {textQuery.length} / 500
          </div>

          {/* Bottom Section: Upload Button + Image Preview */}
          <div className="px-4 pb-4 pt-2 flex items-center gap-3">
            {/* Upload Image Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="bg-white/5 border-white/20 hover:bg-white/10 text-gray-300 hover:text-white"
            >
              <ImageIcon className="w-4 h-4 mr-2" />
              上传图片
            </Button>

            {/* Image Thumbnail Preview */}
            {uploadedImage && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                className="relative group"
              >
                <div className="relative">
                  <img
                    src={uploadedImage}
                    alt="Uploaded"
                    className="w-12 h-12 rounded-lg object-cover border-2 border-emerald-500 cursor-pointer hover:border-emerald-400 transition-colors"
                    onClick={() => fileInputRef.current?.click()}
                    title="点击更换图片"
                  />
                  
                  {/* Delete Button */}
                  <button
                    onClick={onImageRemove}
                    className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors opacity-0 group-hover:opacity-100"
                    title="删除图片"
                  >
                    <X className="w-3 h-3 text-white" />
                  </button>

                  {/* Overlay hint on hover */}
                  <div className="absolute inset-0 bg-black/60 rounded-lg flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <ImageIcon className="w-4 h-4 text-white" />
                  </div>
                </div>
              </motion.div>
            )}

            {uploadedImage && (
              <span className="text-xs text-emerald-400">
                图片已上传 (点击缩略图可更换)
              </span>
            )}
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
                    <label className="text-sm text-gray-300">召回 Top-K</label>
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
                    <label className="text-sm text-gray-300">精排 Top-K</label>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          <Info className="w-3.5 h-3.5 text-gray-500" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>重排序后最终返回的结果数量</p>
                          <p className="text-xs text-gray-400 mt-1">
                            不能大于召回 Top-K
                          </p>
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
                    onChange={(e) =>
                      onThresholdChange(parseFloat(e.target.value))
                    }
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
      </div>
    </motion.div>
  );
}
