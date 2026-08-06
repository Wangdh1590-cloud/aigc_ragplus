import { ProcessStep } from '../types';

// 延迟工具函数
export const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// 模拟进度条更新
export async function simulateProgress(
  stepId: string,
  updateSteps: (updater: (prev: ProcessStep[]) => ProcessStep[]) => void,
  options: {
    increment?: number;
    delay?: number;
    duration?: string;
  } = {}
) {
  const { increment = 20, delay: delayMs = 100, duration } = options;

  // 更新进度
  for (let progress = 0; progress <= 100; progress += increment) {
    await delay(delayMs);
    updateSteps((prev) =>
      prev.map((step) =>
        step.id === stepId
          ? {
              ...step,
              progress,
              status: progress === 100 ? 'completed' : 'processing',
              duration: progress === 100 ? duration : undefined,
            }
          : step
      )
    );
  }
}

// 开始下一步
export function startNextStep(
  currentStepId: string,
  nextStepId: string,
  updateSteps: (updater: (prev: ProcessStep[]) => ProcessStep[]) => void
) {
  updateSteps((prev) =>
    prev.map((step) =>
      step.id === currentStepId
        ? { ...step, status: 'completed', progress: 100 }
        : step.id === nextStepId
        ? { ...step, status: 'processing' }
        : step
    )
  );
}

// 完整的检索流程模拟
export async function simulateRetrievalProcess(
  updateSteps: (updater: (prev: ProcessStep[]) => ProcessStep[]) => void,
  onComplete?: () => void
) {
  // Step 1: Embedding生成
  await simulateProgress('1', updateSteps, {
    increment: 20,
    delay: 100,
    duration: '0.5s',
  });
  await delay(300);
  startNextStep('1', '2', updateSteps);

  // Step 2: 向量相似度计算
  await simulateProgress('2', updateSteps, {
    increment: 15,
    delay: 80,
    duration: '0.8s',
  });
  await delay(300);
  startNextStep('2', '3', updateSteps);

  // Step 3: 重排序
  await simulateProgress('3', updateSteps, {
    increment: 25,
    delay: 60,
    duration: '0.3s',
  });
  await delay(300);

  // 完成
  updateSteps((prev) =>
    prev.map((step) =>
      step.id === '3' ? { ...step, status: 'completed', progress: 100 } : step
    )
  );

  onComplete?.();
}
