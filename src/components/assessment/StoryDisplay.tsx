
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BookOpen, Target } from 'lucide-react';

interface StoryDisplayProps {
  storyContent: string;
  storyTitle: string;
  gradeLevel: string;
  targetAccuracy: number;
}

export const StoryDisplay: React.FC<StoryDisplayProps> = ({
  storyContent,
  storyTitle,
  gradeLevel,
  targetAccuracy
}) => {
  if (!storyContent) return null;

  return (
    <Card className="mb-8 shadow-2xl border-0 bg-gradient-to-br from-white/95 via-blue-50/30 to-indigo-50/40 backdrop-blur-xl ring-1 ring-blue-100/50 overflow-hidden">
      <CardHeader className="bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-purple-600/10 border-b border-blue-100/30 pb-6">
        <div className="flex items-center gap-4 mb-3">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <CardTitle className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent text-2xl lg:text-3xl font-bold tracking-tight">
            {storyTitle}
          </CardTitle>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="bg-gradient-to-r from-blue-100 to-indigo-100 backdrop-blur-sm rounded-xl px-4 py-2 shadow-sm ring-1 ring-blue-200/30">
            <span className="font-semibold text-blue-700">Grade {gradeLevel}</span>
          </div>
          <div className="flex items-center gap-2 bg-gradient-to-r from-green-100 to-emerald-100 backdrop-blur-sm rounded-xl px-4 py-2 shadow-sm ring-1 ring-green-200/30">
            <Target className="h-4 w-4 text-green-600" />
            <span className="font-semibold text-green-700">Target: {targetAccuracy}%</span>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-8">
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-50/60 via-indigo-50/40 to-purple-50/30 rounded-2xl blur-sm"></div>
          <div className="relative bg-gradient-to-br from-blue-50/80 via-white/60 to-indigo-50/80 backdrop-blur-sm p-8 rounded-2xl shadow-xl border border-blue-100/40 ring-1 ring-white/30">
            <p className="text-blue-900/90 leading-relaxed text-lg lg:text-xl font-medium tracking-wide">
              {storyContent}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
