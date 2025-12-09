
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface AssessmentSetupProps {
  category: string;
  selectedStory: string;
  onCategoryChange: (category: string) => void;
  onStoryChange: (storyId: string) => void;
  stories: any[];
  gradeLevel: string;
}

export const AssessmentSetup: React.FC<AssessmentSetupProps> = ({
  category,
  selectedStory,
  onCategoryChange,
  onStoryChange,
  stories,
  gradeLevel
}) => {
  return (
    <Card className="mb-6 shadow-lg">
      <CardHeader>
        <CardTitle className="text-blue-600">Assessment Setup</CardTitle>
        {gradeLevel && (
          <p className="text-sm text-blue-500">
            Selected Grade Level: <span className="font-medium">{gradeLevel}</span>
          </p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="block text-blue-600 font-medium mb-2">Choose Language Category</label>
          <Select value={category} onValueChange={onCategoryChange}>
            <SelectTrigger>
              <SelectValue placeholder="Select language category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="English">English</SelectItem>
              <SelectItem value="Filipino">Filipino</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {category && gradeLevel && (
          <div>
            <label className="block text-blue-600 font-medium mb-2">Choose Story to Read</label>
            <Select value={selectedStory} onValueChange={onStoryChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select a story" />
              </SelectTrigger>
              <SelectContent>
                {stories.map((story: any) => (
                  <SelectItem key={story.id} value={story.id}>{story.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
