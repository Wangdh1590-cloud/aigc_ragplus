import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, Loader2, ArrowRight } from 'lucide-react';
import { Progress } from './ui/progress';
import { ProcessStep } from '../types';

interface ProcessVisualizationProps {
  isVisible: boolean;
  steps: ProcessStep[];
}

export function ProcessVisualization({ isVisible, steps }: ProcessVisualizationProps) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-4xl mx-auto px-6 mb-8"
        >
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 backdrop-blur-sm">
            <h3 className="text-white mb-6 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-blue-400" />
              检索过程可视化
            </h3>
            
            <div className="space-y-6">
              {steps.map((step, index) => (
                <div key={step.id} className="flex items-start gap-4">
                  {/* Step Icon */}
                  <div className="flex-shrink-0">
                    {step.status === 'completed' ? (
                      <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center border border-emerald-500">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                      </div>
                    ) : step.status === 'processing' ? (
                      <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center border border-blue-500">
                        <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center border border-white/20">
                        <div className="w-2 h-2 rounded-full bg-gray-500" />
                      </div>
                    )}
                  </div>
                  
                  {/* Step Content */}
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-300">{step.name}</span>
                        {step.duration && step.status === 'completed' && (
                          <span className="text-xs text-gray-500">({step.duration})</span>
                        )}
                      </div>
                      
                      {step.status === 'processing' && (
                        <span className="text-xs text-blue-400">{step.progress}%</span>
                      )}
                    </div>
                    
                    {step.status !== 'pending' && (
                      <Progress 
                        value={step.progress} 
                        className="h-2"
                      />
                    )}
                  </div>
                  
                  {/* Arrow between steps */}
                  {index < steps.length - 1 && (
                    <div className="absolute left-[29px] mt-12 w-px h-6 bg-white/10" />
                  )}
                </div>
              ))}
            </div>
            
            {/* Timeline visualization */}
            <div className="mt-6 pt-6 border-t border-white/10">
              <div className="flex items-center gap-2 mb-3">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-sm text-gray-400">处理时间线</span>
              </div>
              
              <div className="flex items-center gap-2">
                {steps.map((step, index) => (
                  <React.Fragment key={step.id}>
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ delay: index * 0.2, duration: 0.4 }}
                      className={`h-2 rounded-full flex-1 ${
                        step.status === 'completed'
                          ? 'bg-gradient-to-r from-emerald-500 to-blue-500'
                          : step.status === 'processing'
                          ? 'bg-blue-500 animate-pulse'
                          : 'bg-white/10'
                      }`}
                      style={{ transformOrigin: 'left' }}
                    />
                    {index < steps.length - 1 && (
                      <ArrowRight className="w-4 h-4 text-gray-600 flex-shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}