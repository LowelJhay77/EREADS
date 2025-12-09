
import React, { useState, useCallback, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, Download, Trash2, FileText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Assessment } from '@/types';
import { exportAssessment } from '@/utils/exportUtils';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import SearchAndFilter from '@/components/SearchAndFilter';
import { useAuth } from '@/contexts/AuthContext';

const StudentRecords = () => {
  const [assessments, setAssessments] = useLocalStorage<Assessment[]>('assessments', []);
  const [searchTerm, setSearchTerm] = useState('');
  const [gradeFilter, setGradeFilter] = useState('');
  const [sortBy, setSortBy] = useState('');
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  // Filter assessments to show only current user's data
  const userAssessments = React.useMemo(() => {
    const currentUserId = user?.id || localStorage.getItem('currentUserId');
    return assessments.filter(assessment => 
      assessment.teacherId === currentUserId || 
      (!assessment.teacherId && currentUserId) // For legacy data without teacherId
    );
  }, [assessments, user]);

  const filteredAndSortedAssessments = useMemo(() => {
    console.log('User assessments:', userAssessments);
    console.log('Current grade filter:', gradeFilter);
    
    const filtered = userAssessments.filter(assessment => {
      const matchesSearch = assessment.student.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           assessment.id.includes(searchTerm);
      
      let matchesGrade = true;
      if (gradeFilter && gradeFilter !== 'all-grades') {
        console.log('Filtering by grade:', gradeFilter);
        
        // Get the grade from multiple possible sources
        const assessmentGrade = assessment.grade_level || 
                               (assessment as any).gradeLevel || 
                               (assessment as any).studentDetails?.gradeLevel;
        
        console.log('Assessment grade data:', assessmentGrade);
        
        // Extract just the number from the filter (e.g., "Grade 1" -> "1")
        const filterGradeNumber = gradeFilter.replace('Grade ', '');
        
        // Handle different grade formats in the data
        let normalizedGrade = '';
        if (typeof assessmentGrade === 'string') {
          normalizedGrade = assessmentGrade.replace('Grade ', '');
        } else if (typeof assessmentGrade === 'number') {
          normalizedGrade = assessmentGrade.toString();
        }
        
        console.log('Normalized grade:', normalizedGrade, 'Filter grade:', filterGradeNumber);
        
        // Compare normalized values
        matchesGrade = normalizedGrade === filterGradeNumber;
      }
      
      console.log(`Assessment ${assessment.id}: search=${matchesSearch}, grade=${matchesGrade}`);
      
      return matchesSearch && matchesGrade;
    });

    console.log('Filtered assessments:', filtered);

    return [...filtered].sort((a, b) => {
      if (sortBy === 'accuracy-high') return b.accuracy - a.accuracy;
      if (sortBy === 'speed-fast') return a.duration - b.duration;
      return 0;
    });
  }, [userAssessments, searchTerm, gradeFilter, sortBy]);

  const handleView = useCallback((assessment: Assessment) => {
    navigate('/assessment-results', {
      state: {
        story: { title: assessment.storyTitle, content: assessment.storyContent },
        duration: assessment.duration,
        accuracy: assessment.accuracy,
        wordAnalysis: assessment.word_analysis || assessment.wordAnalysis || [],
        gradeLevel: assessment.grade_level || (assessment as any).gradeLevel,
        wordsPerMinute: assessment.words_per_minute || (assessment as any).wordsPerMinute,
        student: { 
          name: assessment.student_name || assessment.student,
          gradeLevel: assessment.grade_level || (assessment as any).gradeLevel,
          section: (assessment as any).studentDetails?.section || 'Unknown'
        },
        mispronounced: assessment.mispronounced || [],
        isViewOnly: true,
        fromRecords: true
      }
    });
  }, [navigate]);

  const handleExportSingle = useCallback((assessment: Assessment) => {
    try {
      console.log('Export to Excel clicked');
      exportAssessment(assessment);
      toast({
        title: "Record Exported",
        description: "Assessment record exported to Excel successfully.",
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: "Failed to export assessment record.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleDelete = useCallback((assessmentId: string) => {
    const updatedAssessments = assessments.filter(a => a.id !== assessmentId);
    setAssessments(updatedAssessments);

    toast({
      title: "Record Deleted",
      description: "Assessment record has been deleted.",
    });
  }, [assessments, setAssessments, toast]);

  const formatTime = useCallback((seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-200 via-orange-300 to-orange-200 p-4 pb-20">
      <div className="max-w-md mx-auto">
        {/* Header with Back Button */}
        <div className="flex items-center mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/dashboard')}
            className="p-2 text-blue-600 hover:bg-white/50 rounded-full"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <h1 className="text-2xl font-bold text-blue-600 ml-3">Student Records</h1>
        </div>

        {/* Search and Filters */}
        <SearchAndFilter
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          gradeFilter={gradeFilter}
          onGradeFilterChange={setGradeFilter}
          sortBy={sortBy}
          onSortByChange={setSortBy}
        />

        {/* Debug Info */}
        <div className="mb-4 p-2 bg-white rounded text-xs">
          <p>Total assessments: {assessments.length}</p>
          <p>Filtered results: {filteredAndSortedAssessments.length}</p>
          <p>Current filter: {gradeFilter || 'none'}</p>
          {assessments.length > 0 && (
            <p>Available grades in data: {Array.from(new Set(assessments.map(a => {
              const grade = a.grade_level || (a as any).gradeLevel || (a as any).studentDetails?.gradeLevel;
              return grade ? grade.toString().replace('Grade ', '') : 'undefined';
            }).filter(grade => grade !== 'undefined'))).length}</p>
          )}
        </div>

        {/* Records List */}
        <div className="space-y-3">
          {filteredAndSortedAssessments.length === 0 ? (
            <Card className="shadow-lg">
              <CardContent className="text-center py-8">
                <FileText className="h-12 w-12 text-blue-300 mx-auto mb-3" />
                <p className="text-blue-600">
                  {searchTerm || (gradeFilter && gradeFilter !== 'all-grades') 
                    ? 'No records found matching your search criteria.' 
                    : 'No assessment records yet.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            filteredAndSortedAssessments.map(assessment => {
              // Safely handle mispronounced array - ensure it's always an array
              const mispronounced = Array.isArray(assessment.mispronounced) 
                ? assessment.mispronounced 
                : [];

              // Get grade from multiple possible sources
              const displayGrade = assessment.grade_level || 
                                  (assessment as any).gradeLevel || 
                                  (assessment as any).studentDetails?.gradeLevel || 
                                  'Unknown';

              return (
                <Card key={assessment.id} className="shadow-lg">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <h3 className="font-semibold text-blue-800">{assessment.student}</h3>
                        <p className="text-sm text-blue-600">{assessment.storyTitle}</p>
                        <p className="text-xs text-blue-500">{displayGrade}</p>
                        <p className="text-xs text-blue-400">
                          {new Date(assessment.date).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-green-600">{assessment.accuracy}%</p>
                        <p className="text-xs text-blue-600">{formatTime(assessment.duration)}</p>
                      </div>
                    </div>
                    
                    {mispronounced.length > 0 && (
                      <div className="mb-3">
                        <p className="text-xs text-orange-600 mb-1">Mispronounced:</p>
                        <div className="flex flex-wrap gap-1">
                          {mispronounced.slice(0, 3).map((word, index) => (
                            <span key={index} className="bg-orange-100 text-orange-800 px-1 py-0.5 rounded text-xs">
                              {word}
                            </span>
                          ))}
                          {mispronounced.length > 3 && (
                            <span className="text-xs text-orange-600">+{mispronounced.length - 3} more</span>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleView(assessment)}
                        size="sm"
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                      <Button
                        onClick={() => handleExportSingle(assessment)}
                        size="sm"
                        variant="outline"
                        className="flex-1 border-green-600 text-green-600 hover:bg-green-50"
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Export
                      </Button>
                      <Button
                        onClick={() => handleDelete(assessment.id)}
                        size="sm"
                        variant="outline"
                        className="border-red-600 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentRecords;
