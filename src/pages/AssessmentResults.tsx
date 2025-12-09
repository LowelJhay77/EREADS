
import React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate, useLocation } from 'react-router-dom';
import { Clock, Target, Save, Download, ArrowLeft } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const AssessmentResults = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  
  const { 
    student, 
    story, 
    duration, 
    accuracy, 
    fluencyScore, 
    pronunciationScore, 
    continuityRate,
    wordAnalysis, 
    gradeLevel, 
    wordsPerMinute,
    totalWords,
    correctWords,
    needsImprovementWords,
    mispronounced,
    unspoken,
    transcribedText,
    isViewOnly, 
    fromRecords 
  } = location.state || {
    student: null,
    story: { title: 'Sample Story', content: 'Sample content' },
    duration: 60,
    accuracy: 85,
    fluencyScore: 80,
    pronunciationScore: 90,
    continuityRate: 85,
    wordAnalysis: [],
    gradeLevel: '3',
    wordsPerMinute: 50,
    totalWords: 0,
    correctWords: 0,
    needsImprovementWords: 0,
    mispronounced: 0,
    unspoken: 0,
    transcribedText: '',
    isViewOnly: false,
    fromRecords: false
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const getWordColor = (status: string) => {
    switch (status) {
      case 'correct':
        return 'bg-green-100 text-green-800 border-green-300';
      case 'unspoken':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'needs-improvement':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'mispronounced':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getStatusCounts = () => {
    if (!wordAnalysis || wordAnalysis.length === 0) {
      return { 
        correct: correctWords || 0, 
        unspoken: unspoken || 0, 
        needsimprovement: needsImprovementWords || 0, 
        mispronounced: Array.isArray(mispronounced) ? mispronounced.length : 0 
      };
    }
    
    return wordAnalysis.reduce((counts: any, word: any) => {
      const status = word.status.replace('-', '').toLowerCase();
      counts[status] = (counts[status] || 0) + 1;
      return counts;
    }, { correct: 0, unspoken: 0, needsimprovement: 0, mispronounced: 0 });
  };

  const statusCounts = getStatusCounts();

  const handleSave = () => {
    const assessments = JSON.parse(localStorage.getItem('assessments') || '[]');
    const newAssessment = {
      id: Date.now().toString(),
      storyTitle: story.title,
      storyContent: story.content,
      duration,
      accuracy,
      fluencyScore: fluencyScore || 0,
      pronunciationScore: pronunciationScore || 0,
      continuityRate: continuityRate || 0,
      wordAnalysis: wordAnalysis || [],
      word_analysis: wordAnalysis || [], // Also save in snake_case for compatibility
      gradeLevel,
      grade_level: gradeLevel,
      wordsPerMinute,
      words_per_minute: wordsPerMinute,
      totalWords: totalWords || (wordAnalysis ? wordAnalysis.length : 0),
      correctWords: correctWords || statusCounts.correct,
      needsImprovementWords: needsImprovementWords || statusCounts.needsimprovement,
      unspoken: unspoken || statusCounts.unspoken,
      transcribedText: transcribedText || '',
      date: new Date().toISOString(),
      student: student ? student.name : 'Unknown Student',
      student_name: student ? student.name : 'Unknown Student',
      studentId: student ? student.id : null,
      studentDetails: student,
      teacherId: localStorage.getItem('currentUserId') || 'unknown', // Add user isolation
      mispronounced: wordAnalysis ? wordAnalysis.filter((w: any) => w.status === 'mispronounced').map((w: any) => w.original) : []
    };
    
    assessments.push(newAssessment);
    localStorage.setItem('assessments', JSON.stringify(assessments));

    toast({
      title: "Assessment Saved",
      description: "The assessment results have been saved successfully.",
    });

    navigate('/dashboard');
  };

  const handleExport = () => {
    const assessmentData = {
      story: story.title,
      accuracy: `${accuracy}%`,
      readingSpeed: formatTime(duration),
      wordsPerMinute: `${wordsPerMinute} WPM`,
      correctWords: statusCounts.correct,
      unspokenWords: statusCounts.unspoken,
      needsImprovementWords: statusCounts.needsimprovement,
      mispronounced: statusCounts.mispronounced,
      gradeLevel: `Grade ${gradeLevel}`,
      date: new Date().toLocaleDateString()
    };

    const csvContent = Object.entries(assessmentData)
      .map(([key, value]) => `${key},${value}`)
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assessment-results-${Date.now()}.csv`;
    a.click();

    toast({
      title: "Results Exported",
      description: "Assessment results exported to CSV file.",
    });
  };

  const handleBack = () => {
    if (fromRecords) {
      navigate('/student-records');
    } else {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-200 via-orange-300 to-orange-200 p-4">
      <div className="max-w-md mx-auto">
        {/* Header with Back Button */}
        <div className="flex items-center mb-6">
          <Button
            variant="ghost"
            onClick={handleBack}
            className="p-2 text-blue-600 hover:bg-white/50 rounded-full"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <div className="text-center flex-1">
            <h1 className="text-2xl font-bold text-blue-600">Assessment Results</h1>
            <p className="text-blue-500">{story.title}</p>
          </div>
        </div>

        {/* Student Information */}
        {student && (
          <Card className="mb-6 shadow-lg">
            <CardHeader>
              <CardTitle className="text-blue-600">Student Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-blue-600 font-medium">Name:</span>
                  <span className="text-blue-800">{student.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-600 font-medium">Grade:</span>
                  <span className="text-blue-800">{student.gradeLevel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-600 font-medium">Section:</span>
                  <span className="text-blue-800">{student.section}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-blue-600 font-medium">Age:</span>
                  <span className="text-blue-800">{student.age} years old</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Results Cards */}
        <div className="space-y-4 mb-6">
          {/* Accuracy & Speed */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="shadow-lg">
              <CardContent className="flex items-center p-4">
                <Target className="h-8 w-8 text-green-500 mr-3" />
                <div className="flex-1">
                  <p className="text-blue-600 font-medium">Accuracy</p>
                  <p className="text-2xl font-bold text-green-600">{accuracy}%</p>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-lg">
              <CardContent className="flex items-center p-4">
                <Clock className="h-8 w-8 text-blue-500 mr-3" />
                <div className="flex-1">
                  <p className="text-blue-600 font-medium">Speed</p>
                  <p className="text-lg font-bold text-blue-600">{wordsPerMinute} WPM</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Legend */}
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="text-blue-600 text-sm">Color Legend</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-100 border border-green-300 rounded"></div>
                <span className="text-sm text-gray-700">Correct ({statusCounts.correct})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-100 border border-blue-300 rounded"></div>
                <span className="text-sm text-gray-700">Unspoken ({statusCounts.unspoken})</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-yellow-100 border border-yellow-300 rounded"></div>
                <span className="text-sm text-gray-700">Needs Improvement ({statusCounts.needsimprovement})</span>
              </div>
            </CardContent>
          </Card>

          {/* Word Analysis */}
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="text-blue-600">Word-by-Word Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-1 text-sm">
                {wordAnalysis && wordAnalysis.length > 0 ? (
                  wordAnalysis.map((word: any, index: number) => (
                    <span
                      key={index}
                      className={`px-2 py-1 rounded border ${getWordColor(word.status)}`}
                    >
                      {word.original}
                    </span>
                  ))
                ) : (
                  <p className="text-gray-500">No word analysis available</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action Buttons */}
        {!isViewOnly && (
          <div className="space-y-3">
            <Button
              onClick={handleSave}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-full text-lg font-semibold"
            >
              <Save className="h-5 w-5 mr-2" />
              Save Results
            </Button>
            
            <Button
              onClick={handleExport}
              variant="outline"
              className="w-full border-blue-600 text-blue-600 hover:bg-blue-50 py-3 rounded-full text-lg font-semibold"
            >
              <Download className="h-5 w-5 mr-2" />
              Export to Excel
            </Button>
          </div>
        )}

        {isViewOnly && (
          <Button
            onClick={handleExport}
            className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-full text-lg font-semibold"
          >
            <Download className="h-5 w-5 mr-2" />
            Export Results
          </Button>
        )}
      </div>
    </div>
  );
};

export default AssessmentResults;
