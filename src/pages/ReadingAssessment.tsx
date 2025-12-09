
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { StoryDisplay } from '@/components/assessment/StoryDisplay';
import { RecordingControls } from '@/components/assessment/RecordingControls';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { analyzeSpeech, calculateReadingMetrics } from '@/utils/speechAnalysis';
import { useAuth } from '@/contexts/AuthContext';

interface Student {
  id: string;
  name: string;
  gradeLevel: string;
  section: string;
  age: number;
  dateAdded: string;
  teacherId: string;
}

interface Story {
  id: string;
  title: string;
  content: string;
}

interface LocationState {
  student: Student;
  story: Story;
  gradeLevel: string;
  category: string;
}

const ReadingAssessment = () => {
  const [countdown, setCountdown] = useState(0);
  const [recordingStartTime, setRecordingStartTime] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();

  const state = location.state as LocationState;

  // Redirect if no state is provided
  useEffect(() => {
    if (!state || !state.student || !state.story) {
      toast({
        title: "Assessment Setup Required",
        description: "Please complete the assessment setup first.",
        variant: "destructive",
      });
      navigate('/start-assessment');
    }
  }, [state, navigate, toast]);

  const handleRecordingComplete = async (audioBlob: Blob) => {
    const endTime = Date.now();
    let duration = recordingStartTime ? (endTime - recordingStartTime) / 1000 : 0;
    
    // Ensure minimum duration for meaningful calculation
    if (duration < 1) {
      duration = 1; // Set minimum 1 second for calculation purposes
    }
    
    console.log('Recording duration calculated:', duration, 'seconds');
    
    if (!state?.story) {
      toast({
        title: "Error",
        description: "Story not found. Please restart the assessment.",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsAnalyzing(true);
      console.log('Starting analysis for story:', state.story.title);
      
      const analysisResult = await analyzeSpeech(audioBlob, state.story.content, state.gradeLevel);
      
      // Show specific error message if rate limited
      if (analysisResult.isRateLimited) {
        toast({
          title: "Speech Analysis Temporarily Unavailable",
          description: "Due to high usage, speech analysis is currently rate limited. The assessment has been saved with basic results. Please try again in a few minutes for full analysis.",
          variant: "destructive",
        });
      } else if (analysisResult.apiError && !analysisResult.isRateLimited) {
        toast({
          title: "Speech Analysis Error",
          description: "There was an issue analyzing your speech. The assessment has been saved with basic results.",
          variant: "destructive",
        });
      }
      
      const metrics = calculateReadingMetrics(
        analysisResult.wordAnalysis,
        duration,
        state.gradeLevel
      );

      console.log('Analysis completed:', { metrics, analysisResult });

      // Save to offline storage first (RxDB) with enhanced metrics
      const assessment = {
        id: Date.now().toString(),
        student: state.student.name,
        storyTitle: state.story.title,
        accuracy: metrics.accuracy,
        fluencyScore: metrics.fluencyScore || 0,
        pronunciationScore: metrics.pronunciationScore || 0,
        continuityRate: metrics.continuityRate || 0,
        duration: Math.round(duration),
        wordsPerMinute: metrics.wordsPerMinute,
        totalWords: metrics.totalWords,
        correctWords: metrics.correctWords,
        needsImprovementWords: metrics.needsImprovementWords,
        mispronounced: analysisResult.wordAnalysis.filter((word: any) => word.status === 'mispronounced').map((word: any) => word.original || word.text) || [],
        wordAnalysis: analysisResult.wordAnalysis,
        transcribedText: analysisResult.transcribedText || '',
        date: new Date().toISOString(),
        teacherId: user?.id || state.student.teacherId,
        gradeLevel: state.gradeLevel,
        is_synced: false
      };

      // Store in RxDB for offline support
      try {
        const { getDatabase } = await import('@/lib/rxdb');
        const db = await getDatabase();
        await db.assessments.insert(assessment);
        console.log('Assessment saved to offline storage');
      } catch (rxdbError) {
        console.warn('RxDB storage failed, using localStorage fallback:', rxdbError);
        
        // Store in localStorage with teacher isolation for backward compatibility
        if (user?.id) {
          const storageKey = `assessments_${user.id}`;
          const assessments = JSON.parse(localStorage.getItem(storageKey) || '[]');
          assessments.push(assessment);
          localStorage.setItem(storageKey, JSON.stringify(assessments));
        }
      }

      // Save to Supabase database with proper UUID handling
      try {
        const { supabase } = await import('@/integrations/supabase/client');
        
        // Generate a proper UUID for the student if the current ID is not a valid UUID
        let studentUuid = state.student.id;
        if (!state.student.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
          // Generate a deterministic UUID based on the student ID
          const { v5: uuidv5 } = await import('uuid');
          const namespace = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'; // DNS namespace UUID
          studentUuid = uuidv5(state.student.id, namespace);
          console.log('Generated UUID for student:', studentUuid);
        }
        
        const assessmentData = {
          student_id: studentUuid,
          student_name: state.student.name,
          story_title: state.story.title,
          story_content: state.story.content,
          grade_level: state.gradeLevel,
          language_category: state.category,
          accuracy: metrics.accuracy,
          words_per_minute: metrics.wordsPerMinute,
          duration: Math.round(duration),
          word_analysis: analysisResult.wordAnalysis as any,
        };

        console.log('Saving assessment with data:', assessmentData);

        const { error } = await supabase
          .from('assessments')
          .insert(assessmentData);

        if (error) {
          console.error('Error saving assessment:', error);
          toast({
            title: "Save Warning",
            description: "Assessment completed but failed to save to database.",
            variant: "destructive",
          });
        } else {
          console.log('Assessment saved successfully to database');
          if (!analysisResult.isRateLimited && !analysisResult.apiError) {
            toast({
              title: "Assessment Completed",
              description: "Results saved successfully!",
            });
          }
        }
      } catch (error) {
        console.error('Database error:', error);
        toast({
          title: "Save Warning",
          description: "Assessment completed but failed to save to database.",
          variant: "destructive",
        });
      }
      
      // Navigate to results with comprehensive metrics and error info
      navigate('/assessment-results', {
        state: {
          student: state.student,
          story: state.story,
          duration: Math.round(duration),
          accuracy: metrics.accuracy,
          fluencyScore: metrics.fluencyScore || 0,
          pronunciationScore: metrics.pronunciationScore || 0,
          continuityRate: metrics.continuityRate || 0,
          wordAnalysis: analysisResult.wordAnalysis,
          gradeLevel: state.gradeLevel,
          wordsPerMinute: metrics.wordsPerMinute,
          totalWords: metrics.totalWords,
          correctWords: metrics.correctWords,
          needsImprovementWords: metrics.needsImprovementWords,
          mispronounced: metrics.mispronounced,
          unspoken: metrics.unspoken,
          transcribedText: analysisResult.transcribedText,
          isRateLimited: analysisResult.isRateLimited,
          apiError: analysisResult.apiError
        }
      });
    } catch (error) {
      console.error('Analysis error:', error);
      toast({
        title: "Analysis Error",
        description: "Failed to analyze recording. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const {
    isRecording,
    isPaused,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
  } = useAudioRecorder({ onRecordingComplete: handleRecordingComplete });

  const startCountdown = () => {
    let count = 5;
    setCountdown(count);
    
    const timer = setInterval(() => {
      count--;
      setCountdown(count);
      
      if (count === 0) {
        clearInterval(timer);
        setCountdown(-1); // Show "Start!"
        setTimeout(() => {
          setCountdown(0);
          setRecordingStartTime(Date.now());
          startRecording();
        }, 1000);
      }
    }, 1000);
  };

  // Philippines DepEd Reading Accuracy Standards by Grade Level
  const getAccuracyStandards = (grade: string) => {
    const standards = {
      '1': { target: 85, excellent: 95, needsImprovement: 70 },
      '2': { target: 88, excellent: 96, needsImprovement: 75 },
      '3': { target: 90, excellent: 97, needsImprovement: 80 },
      '4': { target: 92, excellent: 98, needsImprovement: 85 },
      '5': { target: 94, excellent: 98, needsImprovement: 88 },
      '6': { target: 95, excellent: 99, needsImprovement: 90 }
    };
    return standards[grade as keyof typeof standards] || standards['3'];
  };

  if (!state) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-200 via-orange-300 to-orange-200 p-4">
      <div className="max-w-md mx-auto">
        {/* Header with Back Button */}
        <div className="flex items-center mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/start-assessment')}
            className="p-2 text-blue-600 hover:bg-white/50 rounded-full"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <h1 className="text-2xl font-bold text-blue-600 ml-3">Reading Assessment</h1>
        </div>

        {/* Student Info */}
        <div className="bg-white/90 backdrop-blur-sm rounded-xl p-4 mb-6 shadow-lg">
          <h3 className="text-lg font-semibold text-blue-600 mb-2">Student Information</h3>
          <p className="text-blue-800"><span className="font-medium">Name:</span> {state.student.name}</p>
          <p className="text-blue-800"><span className="font-medium">Grade:</span> {state.student.gradeLevel}</p>
          <p className="text-blue-800"><span className="font-medium">Language:</span> {state.category}</p>
        </div>

        <StoryDisplay
          storyContent={state.story.content}
          storyTitle={state.story.title}
          gradeLevel={state.gradeLevel}
          targetAccuracy={getAccuracyStandards(state.gradeLevel).target}
        />

        <RecordingControls
          countdown={countdown}
          isRecording={isRecording}
          isPaused={isPaused}
          isAnalyzing={isAnalyzing}
          onStartCountdown={startCountdown}
          onStopRecording={stopRecording}
          onPauseRecording={pauseRecording}
          onResumeRecording={resumeRecording}
        />
      </div>
    </div>
  );
};

export default ReadingAssessment;
