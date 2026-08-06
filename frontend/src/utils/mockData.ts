import { SearchResult } from '../types';

// 生成模拟检索结果
export function generateMockResults(count: number, query: string = '查询'): SearchResult[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `result-${i}`,
    imageUrl: `https://images.unsplash.com/photo-${1500000000000 + i * 1000000}?w=400&h=300&fit=crop`,
    title: `图片 ${i + 1}`,
    description: `与 "${query}" 相关的图片内容描述`,
    relevanceScore: 0.95 - i * 0.05,
    rerankScore: 0.92 - i * 0.04,
    category: `category_${String(i + 1).padStart(3, '0')}`,
    metadata: {
      filename: `image_${String(i + 1).padStart(3, '0')}.jpg`,
      uploadTime: '2024-01-15 10:30:00',
      fileSize: '2.3 MB',
    },
  }));
}

// 预设的模拟结果数据（用于检索模式）
export const PRESET_MOCK_RESULTS: SearchResult[] = [
  {
    id: '1',
    imageUrl: 'https://images.unsplash.com/photo-1625932197913-68755c94c51f?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxyZWQlMjBzcG9ydHMlMjBjYXIlMjBoaWdod2F5fGVufDF8fHx8MTc2ODI4NTM0Nnww&ixlib=rb-4.1.0&q=80&w=1080',
    title: '红色跑车高速行驶',
    score: 95,
    tags: ['跑车', '高速公路', '红色', '运动'],
    dimensions: '1920x1080',
    format: 'JPG',
  },
  {
    id: '2',
    imageUrl: 'https://images.unsplash.com/photo-1598399929533-847def01aa41?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxzdW5zZXQlMjBiZWFjaCUyMG9jZWFufGVufDF8fHx8MTc2ODI0MjQzMnww&ixlib=rb-4.1.0&q=80&w=1080',
    title: '日落海滩美景',
    score: 88,
    tags: ['日落', '海滩', '海洋', '自然'],
    dimensions: '1920x1280',
    format: 'JPG',
  },
  {
    id: '3',
    imageUrl: 'https://images.unsplash.com/photo-1695067440629-b5e513976100?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtb2Rlcm4lMjBhcmNoaXRlY3R1cmUlMjBidWlsZGluZ3xlbnwxfHx8fDE3NjgyMjg0MjJ8MA&ixlib=rb-4.1.0&q=80&w=1080',
    title: '现代建筑设计',
    score: 82,
    tags: ['建筑', '现代', '设计', '都市'],
    dimensions: '1920x1080',
    format: 'JPG',
  },
  {
    id: '4',
    imageUrl: 'https://images.unsplash.com/photo-1677022733442-99d2d7c60c6f?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHx0ZWNobm9sb2d5JTIwY29tcHV0ZXIlMjB3b3Jrc3BhY2V8ZW58MXx8fHwxNzY4Mjg1MzQ3fDA&ixlib=rb-4.1.0&q=80&w=1080',
    title: '科技工作空间',
    score: 76,
    tags: ['科技', '工作', '电脑', '办公'],
    dimensions: '1920x1280',
    format: 'JPG',
  },
  {
    id: '5',
    imageUrl: 'https://images.unsplash.com/photo-1597434429739-2574d7e06807?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtb3VudGFpbiUyMGxhbmRzY2FwZSUyMG5hdHVyZXxlbnwxfHx8fDE3NjgyMTY4Mjd8MA&ixlib=rb-4.1.0&q=80&w=1080',
    title: '山脉自然风光',
    score: 91,
    tags: ['山脉', '自然', '风景', '户外'],
    dimensions: '1920x1080',
    format: 'JPG',
  },
  {
    id: '6',
    imageUrl: 'https://images.unsplash.com/photo-1549170895-c80d3f2049d8?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxjb2ZmZWUlMjBjdXAlMjBtb3JuaW5nfGVufDF8fHx8MTc2ODE5NTA0MHww&ixlib=rb-4.1.0&q=80&w=1080',
    title: '清晨咖啡时光',
    score: 68,
    tags: ['咖啡', '早晨', '饮品', '生活'],
    dimensions: '1920x1280',
    format: 'JPG',
  },
];
