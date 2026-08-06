import React, { useRef, useState } from 'react';
import { Send, Image as ImageIcon, X } from 'lucide-react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { motion, AnimatePresence } from 'motion/react';

interface AgentInputProps {
  onSendMessage: (text: string, image: string | null) => void;
  isLoading: boolean;
}

export function AgentInput({ onSendMessage, isLoading }: AgentInputProps) {
  const [inputText, setInputText] = useState('');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSend = () => {
    if ((inputText.trim() || uploadedImage) && !isLoading) {
      onSendMessage(inputText.trim(), uploadedImage);
      setInputText('');
      setUploadedImage(null);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px';
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[#0F172A]/95 backdrop-blur-xl border-t border-white/10">
      <div className="max-w-4xl mx-auto px-6 py-4">
        {/* Image Preview */}
        <AnimatePresence>
          {uploadedImage && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mb-3"
            >
              <div className="relative inline-block">
                <img
                  src={uploadedImage}
                  alt="Uploaded"
                  className="h-20 rounded-lg object-cover border-2 border-emerald-500"
                />
                <button
                  onClick={() => setUploadedImage(null)}
                  className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4 text-white" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input Area */}
        <div className="flex items-end gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="flex-shrink-0 bg-white/5 border-white/20 hover:bg-white/10 text-gray-300"
          >
            <ImageIcon className="w-5 h-5" />
          </Button>

          <div className="flex-1 bg-white/5 border border-white/20 rounded-xl overflow-hidden">
            <Textarea
              ref={textareaRef}
              value={inputText}
              onChange={handleTextChange}
              onKeyDown={handleKeyDown}
              placeholder="输入消息...（Shift+Enter 换行，Enter 发送）"
              disabled={isLoading}
              className="w-full bg-transparent border-0 text-white placeholder:text-gray-500 resize-none focus:ring-0 focus:outline-none min-h-[52px] max-h-[200px]"
              rows={1}
            />
          </div>

          <Button
            onClick={handleSend}
            disabled={(!inputText.trim() && !uploadedImage) || isLoading}
            size="icon"
            className="flex-shrink-0 bg-gradient-to-r from-blue-500 to-emerald-500 hover:from-blue-600 hover:to-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>

        {/* Hint */}
        <p className="text-xs text-gray-500 mt-2 text-center">
          智能体会分析您的需求并自动调用检索工具
        </p>
      </div>
    </div>
  );
}
