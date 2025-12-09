import React from 'react';
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Assessment } from '@/types';

interface GradeDistributionChartProps {
  assessments: Assessment[];
}

const GradeDistributionChart: React.FC<GradeDistributionChartProps> = ({ assessments }) => {
  // Process data to count assessments per grade
  const gradeData = React.useMemo(() => {
    const gradeCount: { [key: string]: number } = {};
    
    assessments.forEach(assessment => {
      const grade = assessment.grade_level || 
                   (assessment as any).gradeLevel || 
                   (assessment as any).studentDetails?.gradeLevel;
      
      if (grade) {
        const gradeNumber = grade.toString().replace('Grade ', '');
        gradeCount[gradeNumber] = (gradeCount[gradeNumber] || 0) + 1;
      }
    });
    
    // Convert to array format for recharts and sort by grade number
    return Object.entries(gradeCount)
      .map(([grade, count]) => ({
        grade: `Grade ${grade}`,
        count,
        gradeNumber: parseInt(grade)
      }))
      .sort((a, b) => a.gradeNumber - b.gradeNumber);
  }, [assessments]);

  // Color palette for bars
  const colors = [
    '#3B82F6', // blue-500
    '#10B981', // emerald-500
    '#F59E0B', // amber-500
    '#EF4444', // red-500
    '#8B5CF6', // violet-500
    '#EC4899', // pink-500
    '#06B6D4', // cyan-500
  ];

  if (gradeData.length === 0) {
    return (
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="text-blue-600">Grade Distribution Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 text-center py-8">No assessment data available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle className="text-blue-600">Grade Distribution Overview</CardTitle>
        <p className="text-sm text-gray-600">Number of students who have taken assessments by grade level</p>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={gradeData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
              <XAxis 
                dataKey="grade" 
                tick={{ fontSize: 12, fill: '#374151' }}
                tickLine={{ stroke: '#D1D5DB' }}
              />
              <YAxis 
                tick={{ fontSize: 12, fill: '#374151' }}
                tickLine={{ stroke: '#D1D5DB' }}
                axisLine={{ stroke: '#D1D5DB' }}
              />
              <Tooltip 
                cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                contentStyle={{
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '8px',
                  fontSize: '14px'
                }}
                labelStyle={{ color: '#1E293B', fontWeight: '600' }}
                formatter={(value: number) => [`${value} student${value !== 1 ? 's' : ''}`, 'Assessments']}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {gradeData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
};

export default GradeDistributionChart;