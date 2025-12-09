

import React, { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Student, Assessment } from '@/types';
import { ChevronRight, ChevronLeft, TrendingUp, Users, BarChart3 } from 'lucide-react';

const GradeAnalytics = () => {
  const [students] = useLocalStorage<Student[]>('students', []);
  const [showAssessmentData, setShowAssessmentData] = useState(false);

  // Define modern colors for each grade with better contrast
  const GRADE_COLORS = [
    '#6366f1', // Indigo
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444', // Red
    '#8b5cf6', // Violet
    '#06b6d4', // Cyan
  ];

  // Define modern performance colors with accessibility in mind
  const PERFORMANCE_COLORS = {
    'Pass': '#22c55e', // Green-500
    'Failed': '#ef4444', // Red-500
    'Needs Improvement': '#f97316' // Orange-500
  };

  const getStudentDistributionData = () => {
    const grades = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'];
    
    const distributionData = grades.map((grade, index) => {
      const studentsInGrade = students.filter(student => student.gradeLevel === grade);
      return {
        name: grade,
        value: studentsInGrade.length,
        color: GRADE_COLORS[index],
        students: studentsInGrade
      };
    }).filter(item => item.value > 0);

    return distributionData;
  };

  const getAssessmentPerformanceData = () => {
    console.log('Fetching assessment data from localStorage...');
    
    // Try to get assessments from different possible localStorage keys
    let assessments: Assessment[] = [];
    
    // Check common localStorage keys for assessments
    const possibleKeys = ['assessments', 'studentAssessments', 'assessmentRecords'];
    
    for (const key of possibleKeys) {
      try {
        const data = localStorage.getItem(key);
        if (data) {
          const parsedData = JSON.parse(data);
          console.log(`Found data in localStorage key '${key}':`, parsedData);
          if (Array.isArray(parsedData)) {
            assessments = parsedData;
            break;
          }
        }
      } catch (error) {
        console.error(`Error parsing data from localStorage key '${key}':`, error);
      }
    }

    // Also check for individual student records that might contain assessments
    if (assessments.length === 0) {
      try {
        const studentRecords = localStorage.getItem('studentRecords');
        if (studentRecords) {
          const parsedRecords = JSON.parse(studentRecords);
          console.log('Found studentRecords:', parsedRecords);
          
          // Extract assessments from student records if they exist
          if (typeof parsedRecords === 'object') {
            Object.values(parsedRecords).forEach((record: any) => {
              if (record && Array.isArray(record.assessments)) {
                assessments = [...assessments, ...record.assessments];
              } else if (record && record.accuracy !== undefined) {
                // If the record itself is an assessment
                assessments.push(record);
              }
            });
          }
        }
      } catch (error) {
        console.error('Error parsing studentRecords:', error);
      }
    }

    console.log('Final assessments array:', assessments);

    if (assessments.length === 0) {
      return [];
    }

    // Initialize performance counters
    let passCount = 0;
    let failedCount = 0;
    let needsImprovementCount = 0;

    // Process assessments and categorize by performance
    assessments.forEach((assessment: Assessment) => {
      console.log('Processing assessment:', assessment);
      
      if (assessment.accuracy >= 80) {
        passCount++;
      } else if (assessment.accuracy >= 60) {
        needsImprovementCount++;
      } else {
        failedCount++;
      }
    });

    console.log('Performance counts:', { passCount, failedCount, needsImprovementCount });

    // Convert to chart data format
    const performanceData = [
      { 
        name: 'Pass', 
        value: passCount,
        color: PERFORMANCE_COLORS['Pass'] 
      },
      { 
        name: 'Failed', 
        value: failedCount,
        color: PERFORMANCE_COLORS['Failed'] 
      },
      { 
        name: 'Needs Improvement', 
        value: needsImprovementCount,
        color: PERFORMANCE_COLORS['Needs Improvement'] 
      }
    ].filter(item => item.value > 0);

    console.log('Final performance data:', performanceData);
    return performanceData;
  };

  const renderCustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      const totalData = showAssessmentData ? getAssessmentPerformanceData() : getStudentDistributionData();
      const total = totalData.reduce((sum, item) => sum + item.value, 0);
      const percentage = total > 0 ? ((data.value / total) * 100).toFixed(1) : '0';
      
      return (
        <div className="bg-white/95 backdrop-blur-sm p-4 border border-gray-200/50 rounded-xl shadow-xl">
          <p className="font-semibold text-gray-800 text-sm">{data.name}</p>
          <p className="text-sm text-gray-600 mt-1">
            Students: <span className="font-medium text-gray-800">{data.value}</span>
          </p>
          <p className="text-sm text-gray-600">
            Percentage: <span className="font-medium text-gray-800">{percentage}%</span>
          </p>
        </div>
      );
    }
    return null;
  };

  const currentData = showAssessmentData ? getAssessmentPerformanceData() : getStudentDistributionData();
  const totalCount = showAssessmentData ? 
    getAssessmentPerformanceData().reduce((sum, item) => sum + item.value, 0) : 
    students.length;

  return (
    <div className="space-y-6 p-4 max-w-4xl mx-auto">
      {/* Main Chart Card */}
      <Card className="bg-gradient-to-br from-white via-blue-50/30 to-purple-50/30 backdrop-blur-sm shadow-2xl border-0 rounded-3xl overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-blue-600/10 via-purple-600/10 to-indigo-600/10 border-b border-gray-200/30 pb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="text-center lg:text-left space-y-2">
              <div className="flex items-center justify-center lg:justify-start gap-3 mb-2">
                {showAssessmentData ? (
                  <div className="p-2 bg-green-100 rounded-xl">
                    <TrendingUp className="h-6 w-6 text-green-600" />
                  </div>
                ) : (
                  <div className="p-2 bg-blue-100 rounded-xl">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                )}
                <CardTitle className="text-gray-800 text-xl lg:text-2xl font-bold tracking-tight">
                  {showAssessmentData ? 'Assessment Performance Overview' : 'Grade Distribution Overview'}
                </CardTitle>
              </div>
              <div className="bg-white/60 backdrop-blur-sm rounded-2xl px-4 py-2 inline-block">
                <p className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  {showAssessmentData ? `Assessment Results: ${totalCount}` : `Total Students: ${totalCount}`}
                </p>
              </div>
            </div>
            <div className="flex justify-center lg:justify-end">
              {!showAssessmentData && (
                <Button
                  onClick={() => setShowAssessmentData(true)}
                  className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-2.5 rounded-2xl shadow-lg transition-all duration-300 transform hover:scale-105 flex items-center gap-2"
                >
                  <span className="font-medium">View Performance</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              )}
              {showAssessmentData && (
                <Button
                  onClick={() => setShowAssessmentData(false)}
                  className="bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 text-white px-6 py-2.5 rounded-2xl shadow-lg transition-all duration-300 transform hover:scale-105 flex items-center gap-2"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="font-medium">Back to Grades</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 lg:p-8">
          {currentData.length > 0 ? (
            <div className="h-72 sm:h-80 lg:h-96 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={currentData}
                    cx="50%"
                    cy="50%"
                    innerRadius="45%"
                    outerRadius="70%"
                    paddingAngle={3}
                    dataKey="value"
                    strokeWidth={2}
                    stroke="rgba(255, 255, 255, 0.8)"
                  >
                    {currentData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.color}
                        className="drop-shadow-lg hover:drop-shadow-xl transition-all duration-200"
                      />
                    ))}
                  </Pie>
                  <Tooltip content={renderCustomTooltip} />
                  <Legend 
                    verticalAlign="bottom" 
                    height={80}
                    wrapperStyle={{
                      fontSize: '14px',
                      paddingTop: '20px'
                    }}
                    formatter={(value, entry: any) => (
                      <span style={{ color: entry.color }} className="font-semibold text-sm lg:text-base">
                        {value}: {entry.payload.value} students
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-center py-12 lg:py-16">
              <div className="bg-gradient-to-br from-gray-100 to-gray-200 w-20 h-20 lg:w-24 lg:h-24 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
                <BarChart3 className="h-10 w-10 lg:h-12 lg:w-12 text-gray-500" />
              </div>
              <h3 className="text-gray-700 text-lg lg:text-xl font-bold mb-2">
                {showAssessmentData ? 'No Assessment Data Available' : 'No Students Added Yet'}
              </h3>
              <p className="text-gray-500 text-sm lg:text-base max-w-md mx-auto leading-relaxed">
                {showAssessmentData ? 
                  'Students need to complete assessments to see performance analytics.' : 
                  'Add students to your class to view the grade distribution analytics.'
                }
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Breakdown Card */}
      {currentData.length > 0 && (
        <Card className="bg-gradient-to-br from-white via-gray-50/30 to-blue-50/30 backdrop-blur-sm shadow-xl border-0 rounded-3xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-gray-50/50 to-blue-50/50 border-b border-gray-200/30 pb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-100 rounded-xl">
                <BarChart3 className="h-6 w-6 text-indigo-600" />
              </div>
              <CardTitle className="text-gray-800 text-lg lg:text-xl font-bold">
                {showAssessmentData ? 'Detailed Performance Breakdown' : 'Student Distribution Details'}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="p-6 lg:p-8">
            <div className="grid gap-4 lg:gap-5">
              {currentData.map((data, index) => {
                const percentage = totalCount > 0 ? ((data.value / totalCount) * 100).toFixed(1) : '0';
                return (
                  <div 
                    key={data.name}
                    className="group relative p-5 lg:p-6 bg-white/70 backdrop-blur-sm rounded-2xl border border-gray-200/50 shadow-md hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div 
                          className="w-6 h-6 lg:w-8 lg:h-8 rounded-full flex-shrink-0 shadow-lg ring-2 ring-white/50"
                          style={{ backgroundColor: data.color }}
                        ></div>
                        <div>
                          <h3 className="font-bold text-gray-800 text-base lg:text-lg">{data.name}</h3>
                          <p className="text-sm lg:text-base text-gray-600">
                            {data.value} student{data.value !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="bg-gradient-to-r from-white/80 to-gray-100/80 backdrop-blur-sm rounded-xl px-4 py-2 lg:px-5 lg:py-3 shadow-sm">
                          <p className="text-sm lg:text-base font-bold text-gray-700">
                            {percentage}%
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="mt-4 bg-gray-200/50 rounded-full h-2 overflow-hidden">
                      <div 
                        className="h-full rounded-full transition-all duration-1000 ease-out shadow-sm"
                        style={{ 
                          backgroundColor: data.color,
                          width: `${percentage}%`,
                          boxShadow: `0 0 8px ${data.color}40`
                        }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default GradeAnalytics;

