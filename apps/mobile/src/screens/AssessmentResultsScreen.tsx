import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { getAssessmentWithDetails, updateAssessment } from '../api/assessmentApi';
import { formatStudentName } from '../api/studentApi';
import { analyzeError } from '../utils/networkHelpers';
import ErrorDisplay from '../components/ErrorDisplay';
import { WordStatus, WordDetail, WordAnalysis, Token } from '../types/assessment';
import { calculatePhilippineAssessmentResults, tokenizeWithPunctuation } from '../utils/assessmentHelpers';
import { 
  getPhilippineStandardsConfig,
  checkPhilippineBenchmarks
} from '../constants/philippineStandards';
import { 
  calculatePhilIRIReadingLevel,
  calculatePhilIRIComprehensionLevel 
} from '../constants/philIRIStandards';
import { supabase } from '../api/supabaseClient';

type AssessmentResultsScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'AssessmentResults'
>;
type AssessmentResultsScreenRouteProp = RouteProp<TeacherStackParamList, 'AssessmentResults'>;

interface Props {
  navigation: AssessmentResultsScreenNavigationProp;
  route: AssessmentResultsScreenRouteProp;
}

const AssessmentResultsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { assessmentId } = route.params;
  const [assessment, setAssessment] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  
  // Edit mode state
  const [editMode, setEditMode] = useState(false);
  const [wordDetails, setWordDetails] = useState<WordDetail[]>([]);
  const [accuracy, setAccuracy] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [proficiencyLevel, setProficiencyLevel] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  
  // Comprehension metrics state
  const [comprehensionAccuracy, setComprehensionAccuracy] = useState<number | null>(null);
  const [comprehensionLevel, setComprehensionLevel] = useState<string>('');
  const [comprehensionValidationError, setComprehensionValidationError] = useState<string | null>(null);
  
  // Reading accuracy manual edit state
  const [readingAccuracyInput, setReadingAccuracyInput] = useState<string>('');
  
  // Philippine standards state
  const [philippineStandards, setPhilippineStandards] = useState<any>(null);
  const [benchmarkResults, setBenchmarkResults] = useState<any>(null);
  
  // Edit history state
  const [editHistory, setEditHistory] = useState<any[]>([]);
  const [showEditHistory, setShowEditHistory] = useState(false);
  const [loadingEditHistory, setLoadingEditHistory] = useState(false);
  
  // Calculation state
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);

  useEffect(() => {
    fetchAssessment();
    fetchEditHistory();
  }, [assessmentId]);

  useEffect(() => {
    // Initialize word details, accuracy, and WPM when assessment loads
    if (assessment) {
      // Initialize word details - create from transcribed text if word_details missing
      let initialWordDetails: WordDetail[] = [];
      
      if (assessment.word_analysis?.word_details && assessment.word_analysis.word_details.length > 0) {
        // Use existing word details (may include punctuation tokens)
        initialWordDetails = assessment.word_analysis.word_details.map((detail: WordDetail, index: number) => ({
          ...detail,
          position: detail.position ?? index, // Ensure position is set
          original_status: detail.original_status || detail.status, // Preserve original status
        }));
      } else if (assessment.transcribed_text && assessment.stories?.content) {
        // Create word details from transcribed text for manual editing
        // Use tokenizeWithPunctuation to include punctuation as separate tokens
        const storyTokens = tokenizeWithPunctuation(assessment.stories.content, 'unspoken');
        
        const transcribedWords = assessment.transcribed_text
          .toLowerCase()
          .replace(/[^\w\s]/g, '')
          .split(/\s+/)
          .filter((word: string) => word.length > 0);
        
        // Create basic word details for manual editing, including punctuation tokens
        initialWordDetails = storyTokens.map((token: Token, index: number) => {
          // For word tokens, check if they match the transcribed text
          if (token.type === 'word') {
            const wordIndex = storyTokens.slice(0, index).filter(t => t.type === 'word').length;
            const isCorrect = wordIndex < transcribedWords.length && 
                             transcribedWords[wordIndex].toLowerCase() === token.text.toLowerCase();
            
            return {
              word: token.text,
              status: isCorrect ? 'correct' as WordStatus : 'unspoken' as WordStatus,
              position: index,
              manually_edited: false,
            };
          } else {
            // For punctuation tokens, default to correct status
            return {
              word: token.text,
              status: 'correct' as WordStatus,
              position: index,
              manually_edited: false,
            };
          }
        });
      }
      
      setWordDetails(initialWordDetails);
      
      // Initialize metrics - ensure we show actual calculated values, not 0.0
      const initialAccuracy = assessment.accuracy ?? 0;
      const initialWpm = assessment.wpm ?? 0;
      const initialProficiency = assessment.proficiency_level || '';
      
      // If we have 0 values but word analysis exists, try to recalculate
      if ((initialAccuracy === 0 || initialWpm === 0) && initialWordDetails.length > 0) {
        console.log('Detected zero values, attempting recalculation on load');
        recalculateMetrics(initialWordDetails);
      } else {
        // Use existing values
        setAccuracy(initialAccuracy);
        setWpm(initialWpm);
        setProficiencyLevel(initialProficiency);
        
        // Initialize reading accuracy input field
        setReadingAccuracyInput(initialAccuracy > 0 ? initialAccuracy.toFixed(1) : '');
      }
      
      // Initialize comprehension metrics from assessment data
      if (assessment.comprehension_accuracy !== undefined && assessment.comprehension_accuracy !== null) {
        setComprehensionAccuracy(assessment.comprehension_accuracy);
      }
      if (assessment.comprehension_level) {
        setComprehensionLevel(assessment.comprehension_level);
      }
      
      // Initialize Philippine standards if student grade level is available
      if (assessment.students?.grade_level) {
        const gradeLevel = assessment.students.grade_level;
        console.log(`Loading Grade ${gradeLevel} Philippine DepEd standards for assessment results`);
        
        const standards = getPhilippineStandardsConfig(gradeLevel);
        setPhilippineStandards(standards);
        
        const benchmarks = checkPhilippineBenchmarks(
          initialAccuracy,
          initialWpm,
          gradeLevel
        );
        setBenchmarkResults(benchmarks);
        
        console.log(`Grade ${gradeLevel} benchmarks:`, {
          accuracy_target: standards.benchmarks.accuracy_target,
          wpm_target: standards.benchmarks.wpm_target,
          meets_accuracy: benchmarks.meetsAccuracyBenchmark,
          meets_wpm: benchmarks.meetsWPMBenchmark,
          meets_both: benchmarks.meetsBothBenchmarks
        });
      } else {
        console.warn('No grade level found for assessment - cannot load Philippine standards');
      }
    }
  }, [assessment]);

  /**
   * Get color for word status
   * Green for correct, Gray for omission, Orange/Yellow for mispronunciation, Blue for unspoken
   * 
   * **Validates: Requirements 1.2, 3.4, 3.5**
   */
  const getWordColor = (status: WordStatus): string => {
    switch (status) {
      case 'correct':
        return '#4CAF50'; // Green
      case 'omission':
        return '#9E9E9E'; // Gray - word was not spoken
      case 'unspoken':
        return '#2196F3'; // Blue - legacy status
      case 'mispronunciation':
        return '#FF9800'; // Orange/Yellow - word was mispronounced
      default:
        return '#999'; // Gray fallback
    }
  };

  /**
   * Handle word click in edit mode
   * Cycles through: correct → omission → mispronunciation → correct
   * Ensures immediate color updates and visual feedback
   * 
   * **Validates: Requirements 3.4, 3.5**
   */
  const handleWordClick = (index: number) => {
    if (!editMode || index >= wordDetails.length) return;

    const updatedWords = [...wordDetails];
    const currentWord = updatedWords[index];
    const currentStatus = currentWord.status;

    // Cycle through statuses: correct → omission → mispronunciation → correct
    // Note: 'unspoken' is treated as 'omission' for Azure compatibility
    const statusCycle: WordStatus[] = ['correct', 'omission', 'mispronunciation'];
    let currentIndex = statusCycle.indexOf(currentStatus);
    
    // Handle legacy 'unspoken' status
    if (currentIndex === -1 && currentStatus === 'unspoken') {
      currentIndex = 1; // Treat as omission
    }
    
    const nextStatus = statusCycle[(currentIndex + 1) % statusCycle.length];

    // Update word with new status and mark as manually edited
    updatedWords[index] = {
      ...currentWord,
      status: nextStatus,
      manually_edited: true,
      original_status: currentWord.original_status || currentStatus, // Preserve original AI classification
    };

    console.log(`Word "${currentWord.word}" status changed: ${currentStatus} → ${nextStatus} (color: ${getWordColor(nextStatus)})`);
    
    // Update word details immediately for instant color change
    setWordDetails(updatedWords);
    
    // Trigger real-time recalculation
    recalculateMetrics(updatedWords);
  };

  /**
   * Recalculate accuracy, WPM, and proficiency level using Philippine standards
   * Implements proper error handling and fallback calculations
   * Handles real-time updates during manual editing
   */
  const recalculateMetrics = (words: WordDetail[]) => {
    try {
      // Set recalculating state for UI feedback
      setIsRecalculating(true);
      
      // Clear any previous calculation errors
      setCalculationError(null);
      
      // Validate input data
      if (!words || words.length === 0) {
        console.warn('No word details available for recalculation');
        setAccuracy(0);
        setWpm(0);
        setProficiencyLevel('Frustration');
        setIsRecalculating(false);
        return;
      }

      // Count words by status (handle both 'omission' and legacy 'unspoken')
      const correctCount = words.filter((w: WordDetail) => w.status === 'correct').length;
      const incorrectCount = words.filter((w: WordDetail) => w.status === 'mispronunciation').length;
      const skippedCount = words.filter((w: WordDetail) => 
        w.status === 'omission' || w.status === 'unspoken'
      ).length;
      
      // Validate counts
      const totalCounted = correctCount + incorrectCount + skippedCount;
      if (totalCounted !== words.length) {
        console.warn(`Word count mismatch: ${totalCounted} counted vs ${words.length} total`);
      }
      
      // Create updated word analysis
      const updatedWordAnalysis: WordAnalysis = {
        total_words: words.length,
        correct_words: correctCount,
        incorrect_words: incorrectCount,
        skipped_words: skippedCount,
        self_corrections: assessment?.word_analysis?.self_corrections || 0,
        word_details: words,
      };
      
      // Calculate accuracy using proper formula: (correct_words / total_words) * 100
      const newAccuracy = words.length > 0 ? (correctCount / words.length) * 100 : 0;
      const roundedAccuracy = Math.round(newAccuracy * 100) / 100; // Round to 2 decimal places
      
      // Update accuracy immediately for real-time feedback
      setAccuracy(roundedAccuracy);
      
      // Handle duration for WPM calculation with multiple fallback strategies
      let duration = assessment?.duration;
      let durationSource = 'original';
      
      // Strategy 1: Use original duration if available
      if (!duration || duration <= 0) {
        // Strategy 2: Estimate from existing WPM and word count
        if (assessment?.wpm && assessment.wpm > 0 && assessment?.word_analysis?.total_words) {
          duration = (assessment.word_analysis.total_words / assessment.wpm) * 60;
          durationSource = 'estimated_from_wpm';
          console.log(`Estimated duration from original WPM: ${duration} seconds`);
        }
        // Strategy 3: Use a reasonable default based on word count (average reading speed)
        else if (words.length > 0) {
          // Assume average reading speed of 100 WPM for estimation
          duration = (words.length / 100) * 60;
          durationSource = 'estimated_default';
          console.log(`Using default duration estimate: ${duration} seconds`);
        }
      }
      
      // Calculate WPM with improved error handling
      let newWPM = 0;
      let wpmCalculationMethod = 'none';
      
      if (duration && duration > 0) {
        if (assessment?.students?.grade_level) {
          // Try Philippine standards calculation first
          try {
            const gradeLevel = assessment.students.grade_level;
            console.log(`Recalculating metrics using Grade ${gradeLevel} Philippine DepEd standards`);
            
            const results = calculatePhilippineAssessmentResults(
              updatedWordAnalysis,
              duration,
              gradeLevel
            );
            
            newWPM = results.wpm;
            wpmCalculationMethod = 'philippine_standards';
            
            // Update proficiency level and benchmarks from Philippine standards
            setProficiencyLevel(results.proficiencyLevel);
            setBenchmarkResults(results.benchmarkResults);
            
            console.log(`Philippine standards calculation successful: WPM=${newWPM}, Proficiency=${results.proficiencyLevel}`);
          } catch (philippineError) {
            console.warn('Philippine standards calculation failed, using fallback:', philippineError);
            
            // Fallback to basic WPM calculation using correct words
            const minutes = duration / 60;
            newWPM = correctCount / minutes;
            wpmCalculationMethod = 'fallback_correct_words';
          }
        } else {
          // Standard WPM calculation: correct words per minute
          const minutes = duration / 60;
          newWPM = correctCount / minutes;
          wpmCalculationMethod = 'standard_correct_words';
        }
        
        // Round and validate WPM
        newWPM = Math.round(newWPM * 100) / 100; // Round to 2 decimal places
        
        // Sanity check: WPM shouldn't be unreasonably high
        if (newWPM > 500) {
          console.warn(`Unusually high WPM calculated: ${newWPM}, duration: ${duration}s, method: ${wpmCalculationMethod}`);
        }
        
        setWpm(newWPM);
      } else {
        console.warn('No valid duration available for WPM calculation');
        setWpm(0);
        wpmCalculationMethod = 'no_duration';
      }
      
      // Calculate proficiency level using Phil-IRI standards (universal, not grade-specific)
      if (wpmCalculationMethod !== 'philippine_standards') {
        try {
          // Use Phil-IRI reading thresholds (97%, 90%, 89%)
          const proficiency = calculatePhilIRIReadingLevel(roundedAccuracy);
          setProficiencyLevel(proficiency);
          
          console.log(`Phil-IRI reading level calculated: ${roundedAccuracy}% → ${proficiency}`);
        } catch (philIRIError) {
          // Handle Phil-IRI calculation error
          const errorMessage = philIRIError instanceof Error ? philIRIError.message : 'Unknown error';
          console.error('Phil-IRI reading level calculation failed during recalculation:', {
            accuracy: roundedAccuracy,
            error: errorMessage,
            timestamp: new Date().toISOString(),
          });
          
          // Fall back to Frustration level as safe default
          setProficiencyLevel('Frustration');
          
          // Set calculation error for UI display
          setCalculationError(`Unable to calculate reading level: ${errorMessage}`);
          
          // Show user-friendly error message
          Alert.alert(
            'Calculation Error',
            `⚠ Unable to calculate reading proficiency level.\n\nError: ${errorMessage}\n\nThe level has been set to "Frustration" as a safe default.`,
            [
              { text: 'OK', style: 'default' },
              {
                text: 'Retry',
                style: 'default',
                onPress: () => {
                  // Retry the recalculation
                  setCalculationError(null);
                  recalculateMetrics(words);
                }
              }
            ]
          );
        }
        
        // Update benchmarks if we have grade level
        if (assessment?.students?.grade_level) {
          try {
            const benchmarks = checkPhilippineBenchmarks(
              roundedAccuracy,
              newWPM,
              assessment.students.grade_level
            );
            setBenchmarkResults(benchmarks);
          } catch (benchmarkError) {
            console.error('Benchmark calculation failed:', benchmarkError);
            // Don't fail the entire recalculation for benchmark errors
          }
        }
      }
      
      console.log(`Recalculation complete:`, {
        accuracy: roundedAccuracy,
        wpm: newWPM,
        correctWords: correctCount,
        totalWords: words.length,
        duration: duration,
        durationSource,
        wpmMethod: wpmCalculationMethod,
        proficiency: proficiencyLevel
      });
      
      // Clear recalculating state
      setIsRecalculating(false);
      
    } catch (error) {
      console.error('Error recalculating metrics:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setCalculationError(`Calculation failed: ${errorMessage}`);
      
      // Don't completely fail - keep existing values if possible
      if (accuracy === 0 && wpm === 0) {
        // Only reset if we don't have any values
        setAccuracy(0);
        setWpm(0);
        setProficiencyLevel('Frustration');
      }
      
      handleCalculationError(error as Error, 'real-time metric recalculation');
      
      // Clear recalculating state even on error
      setIsRecalculating(false);
    }
  };

  /**
   * Toggle edit mode with proper change detection and reset
   */
  const handleToggleEditMode = () => {
    if (editMode) {
      // Exiting edit mode - check for unsaved changes
      const hasChanges = wordDetails.some((w: WordDetail) => w.manually_edited);
      const hasMetricChanges = 
        assessment && (
          Math.abs((assessment.accuracy || 0) - accuracy) > 0.01 ||
          Math.abs((assessment.wpm || 0) - wpm) > 0.01 ||
          (assessment.proficiency_level || '') !== proficiencyLevel
        );
      
      if (hasChanges || hasMetricChanges) {
        Alert.alert(
          'Unsaved Changes',
          `You have unsaved changes:\n\n` +
          `${hasChanges ? `• ${wordDetails.filter((w: WordDetail) => w.manually_edited).length} words edited\n` : ''}` +
          `${hasMetricChanges ? `• Metrics recalculated\n` : ''}` +
          `\nDo you want to discard these changes?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Discard Changes',
              style: 'destructive',
              onPress: () => {
                // Reset to original assessment data
                console.log('Discarding changes and resetting to original data');
                
                if (assessment?.word_analysis?.word_details) {
                  // Reset word details to original state
                  const originalWordDetails = assessment.word_analysis.word_details.map((detail: WordDetail) => ({
                    ...detail,
                    manually_edited: false,
                    original_status: undefined, // Clear edit tracking
                  }));
                  setWordDetails(originalWordDetails);
                } else {
                  setWordDetails([]);
                }
                
                // Reset metrics to original values
                setAccuracy(assessment?.accuracy || 0);
                setWpm(assessment?.wpm || 0);
                setProficiencyLevel(assessment?.proficiency_level || '');
                
                // Clear any calculation errors
                setCalculationError(null);
                setIsRecalculating(false);
                
                setEditMode(false);
              },
            },
          ]
        );
      } else {
        // No changes, safe to exit
        setEditMode(false);
      }
    } else {
      // Entering edit mode
      console.log('Entering edit mode');
      setEditMode(true);
      
      // Clear any previous calculation errors
      setCalculationError(null);
    }
  };

  /**
   * Save manual edits to database with edit history tracking
   * Ensures proper persistence of word_analysis, accuracy, wpm, and manually_edited flag
   */
  const handleSave = async () => {
    try {
      setIsSaving(true);
      setCalculationError(null);

      // Validate that we have word details to save
      if (!wordDetails || wordDetails.length === 0) {
        Alert.alert('Error', 'No word analysis data to save. Please try refreshing the assessment.');
        return;
      }

      // Prevent save with invalid comprehension score (Requirements: 5.2, 5.3)
      if (comprehensionValidationError) {
        Alert.alert(
          'Invalid Comprehension Score',
          `Cannot save with invalid comprehension score: ${comprehensionValidationError}\n\nPlease correct the comprehension accuracy value before saving.`
        );
        setIsSaving(false);
        return;
      }

      // Perform final recalculation to ensure metrics are up to date
      console.log('Performing final recalculation before save...');
      recalculateMetrics(wordDetails);

      // Build updated word analysis with validation
      const updatedAnalysis: WordAnalysis = {
        total_words: wordDetails.length,
        correct_words: wordDetails.filter(w => w.status === 'correct').length,
        incorrect_words: wordDetails.filter(w => w.status === 'mispronunciation').length,
        skipped_words: wordDetails.filter(w => w.status === 'unspoken').length,
        self_corrections: assessment.word_analysis?.self_corrections || 0,
        word_details: wordDetails.map((word: WordDetail) => ({
          ...word,
          position: word.position ?? wordDetails.indexOf(word), // Ensure position is set
        })),
      };

      // Validate word analysis counts
      const totalCounted = updatedAnalysis.correct_words + updatedAnalysis.incorrect_words + updatedAnalysis.skipped_words;
      if (totalCounted !== updatedAnalysis.total_words) {
        console.warn(`Word count validation failed: ${totalCounted} counted vs ${updatedAnalysis.total_words} total`);
      }

      // Collect edit history entries for words that were manually edited
      const editHistoryEntries = wordDetails
        .map((word: WordDetail, index: number) => {
          if (word.manually_edited && word.original_status && word.original_status !== word.status) {
            return {
              assessment_id: assessmentId,
              word_index: index,
              word_text: word.word,
              old_status: word.original_status,
              new_status: word.status,
              timestamp: new Date().toISOString(),
            };
          }
          return null;
        })
        .filter((entry: any) => entry !== null);

      console.log(`Saving ${editHistoryEntries.length} edit history entries`);

      // Save edit history entries to database (if table exists)
      if (editHistoryEntries.length > 0) {
        try {
          const { error: historyError } = await supabase
            .from('edit_history')
            .insert(editHistoryEntries);

          if (historyError) {
            console.error('Failed to save edit history:', historyError);
            // Don't fail the entire save operation for edit history errors
            // This table might not exist in all environments
          } else {
            console.log('Edit history saved successfully');
          }
        } catch (historyErr) {
          console.error('Edit history table might not exist:', historyErr);
          // Continue with save operation
        }
      }

      // Prepare update data with all required fields including comprehension metrics
      const updateData = {
        accuracy: Number(accuracy.toFixed(2)), // Ensure proper number format
        words_per_minute: Number(wpm.toFixed(2)), // Ensure proper number format  
        proficiency_level: proficiencyLevel,
        word_analysis: updatedAnalysis,
        manually_edited: true,
        // Include comprehension metrics (Requirements: 5.4, 7.4, 8.4, 9.4, 10.5)
        comprehension_accuracy: comprehensionAccuracy !== null ? Number(comprehensionAccuracy.toFixed(2)) : null,
        comprehension_level: comprehensionLevel || null,
      };

      console.log('Saving assessment update:', {
        assessmentId,
        accuracy: updateData.accuracy,
        wpm: updateData.words_per_minute,
        proficiency: updateData.proficiency_level,
        wordCount: updatedAnalysis.total_words,
        correctWords: updatedAnalysis.correct_words,
        comprehensionAccuracy: updateData.comprehension_accuracy,
        comprehensionLevel: updateData.comprehension_level,
      });

      // Update assessment in database
      const { assessment: updatedAssessment, error: updateError } = await updateAssessment(
        assessmentId,
        updateData
      );

      if (updateError) {
        const { userMessage } = analyzeError(updateError);
        console.error('Assessment update failed:', updateError);
        Alert.alert('Save Error', `Failed to save changes: ${userMessage}`);
        return;
      }

      console.log('Assessment updated successfully');

      // Update local state with saved data including comprehension metrics
      setAssessment({
        ...assessment,
        accuracy: updateData.accuracy,
        wpm: updateData.words_per_minute,
        proficiency_level: updateData.proficiency_level,
        word_analysis: updatedAnalysis,
        manually_edited: true,
        comprehension_accuracy: updateData.comprehension_accuracy,
        comprehension_level: updateData.comprehension_level,
      });

      // Verify persistence by refreshing from database
      console.log('Verifying save by refreshing assessment...');
      await fetchAssessment();

      // Refresh edit history
      await fetchEditHistory();

      // Exit edit mode
      setEditMode(false);
      
      // Show success message with details including comprehension metrics
      const editedWordsCount = wordDetails.filter((w: WordDetail) => w.manually_edited).length;
      const comprehensionInfo = updateData.comprehension_accuracy !== null 
        ? `\n• Comprehension Accuracy: ${updateData.comprehension_accuracy}%\n• Comprehension Level: ${updateData.comprehension_level}`
        : '';
      
      Alert.alert(
        'Success', 
        `Changes saved successfully!\n\n` +
        `• ${editedWordsCount} words manually edited\n` +
        `• Reading Accuracy: ${updateData.accuracy}%\n` +
        `• WPM: ${updateData.words_per_minute}\n` +
        `• Reading Level: ${updateData.proficiency_level}` +
        comprehensionInfo
      );

    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      console.error('Save operation failed:', err);
      Alert.alert('Save Error', `Failed to save changes: ${userMessage}`);
    } finally {
      setIsSaving(false);
    }
  };

  const fetchAssessment = async () => {
    try {
      setError(null);
      const { assessment: data, error: fetchError } = await getAssessmentWithDetails(assessmentId);
      
      if (fetchError) {
        const { userMessage } = analyzeError(fetchError);
        setError(userMessage);
      } else {
        setAssessment(data);
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      setError(userMessage);
    } finally {
      setLoading(false);
      setIsRetrying(false);
    }
  };

  /**
   * Fetch edit history for this assessment
   */
  const fetchEditHistory = async () => {
    try {
      setLoadingEditHistory(true);
      const { data, error } = await supabase
        .from('edit_history')
        .select('*')
        .eq('assessment_id', assessmentId)
        .order('timestamp', { ascending: false });

      if (error) {
        console.error('Failed to fetch edit history:', error);
        setEditHistory([]);
      } else {
        setEditHistory(data || []);
      }
    } catch (err) {
      console.error('Error fetching edit history:', err);
      setEditHistory([]);
    } finally {
      setLoadingEditHistory(false);
    }
  };

  const handleRetry = () => {
    setIsRetrying(true);
    setError(null);
    setLoading(true);
    fetchAssessment();
  };

  /**
   * Handle reading accuracy input change
   * Calculates reading level using Phil-IRI thresholds on input change
   * Updates displayed reading level in real-time
   * 
   * Requirements: 7.1, 7.2, 7.3, 11.1, 11.2
   */
  const handleReadingAccuracyChange = (text: string) => {
    try {
      // Clear any previous calculation errors
      setCalculationError(null);
      
      // Update input field state
      setReadingAccuracyInput(text);
      
      // Handle empty input
      if (text === '') {
        // Don't reset accuracy to 0, keep existing value
        return;
      }

      // Parse and validate input
      const value = parseFloat(text);
      
      // Check if input is a valid number
      if (isNaN(value)) {
        console.warn('Invalid reading accuracy input:', text);
        return;
      }

      // Validate range (0-100)
      if (value < 0 || value > 100) {
        console.warn('Reading accuracy out of range:', value);
        return;
      }

      // Update reading accuracy state
      setAccuracy(value);

      // Calculate reading level using Phil-IRI thresholds with error handling
      // Independent: >= 97%, Instructional: 90-96%, Frustration: <= 89%
      try {
        const level = calculatePhilIRIReadingLevel(value);
        
        // Update displayed reading level in real-time
        setProficiencyLevel(level);

        console.log(`Reading level recalculated: ${value}% → ${level}`);
      } catch (philIRIError) {
        // Handle Phil-IRI calculation error
        const errorMessage = philIRIError instanceof Error ? philIRIError.message : 'Unknown error';
        console.error('Phil-IRI reading level calculation failed:', {
          accuracy: value,
          error: errorMessage,
          timestamp: new Date().toISOString(),
        });
        
        // Set calculation error state for UI display
        setCalculationError(`Unable to calculate reading level: ${errorMessage}`);
        
        // Fall back to Frustration level as safe default
        setProficiencyLevel('Frustration');
        
        // Show user-friendly error alert with retry option
        Alert.alert(
          'Calculation Error',
          `⚠ Unable to calculate reading proficiency level.\n\nError: ${errorMessage}\n\nThe level has been set to "Frustration" as a safe default. You can retry the calculation or continue editing.`,
          [
            { text: 'OK', style: 'default' },
            {
              text: 'Retry',
              style: 'default',
              onPress: () => {
                // Retry the calculation
                setCalculationError(null);
                handleReadingAccuracyChange(text);
              }
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error handling reading accuracy change:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Log error with full context
      console.error('Reading accuracy input error:', {
        input: text,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      });
      
      // Set calculation error for UI display
      setCalculationError(`Input processing error: ${errorMessage}`);
    }
  };

  /**
   * Handle comprehension accuracy input change
   * Calculates comprehension level using Phil-IRI thresholds on input change
   * Updates displayed comprehension level in real-time
   * Validates numeric input between 0-100 and displays inline errors
   * 
   * Requirements: 5.2, 5.3, 6.1, 6.2, 6.3, 6.4
   */
  const handleComprehensionAccuracyChange = (text: string) => {
    try {
      // Clear any previous calculation errors
      setCalculationError(null);
      
      // Handle empty input
      if (text === '') {
        setComprehensionAccuracy(null);
        setComprehensionLevel('');
        setComprehensionValidationError(null);
        return;
      }

      // Parse and validate input
      const value = parseFloat(text);
      
      // Check if input is a valid number
      if (isNaN(value)) {
        console.warn('Invalid comprehension accuracy input:', text);
        setComprehensionAccuracy(null);
        setComprehensionLevel('');
        setComprehensionValidationError('Please enter a valid number');
        return;
      }

      // Validate range (0-100)
      if (value < 0) {
        console.warn('Comprehension accuracy below 0:', value);
        setComprehensionAccuracy(value);
        setComprehensionLevel('');
        setComprehensionValidationError('Value must be at least 0');
        return;
      }
      
      if (value > 100) {
        console.warn('Comprehension accuracy above 100:', value);
        setComprehensionAccuracy(value);
        setComprehensionLevel('');
        setComprehensionValidationError('Value must not exceed 100');
        return;
      }

      // Clear validation error for valid input
      setComprehensionValidationError(null);

      // Update comprehension accuracy state
      setComprehensionAccuracy(value);

      // Calculate comprehension level using Phil-IRI thresholds with error handling
      // Independent: >= 80%, Instructional: 59-79%, Frustration: <= 58%
      try {
        const level = calculatePhilIRIComprehensionLevel(value);
        
        // Update displayed comprehension level in real-time
        setComprehensionLevel(level);

        console.log(`Comprehension level calculated: ${value}% → ${level}`);
      } catch (philIRIError) {
        // Handle Phil-IRI calculation error
        const errorMessage = philIRIError instanceof Error ? philIRIError.message : 'Unknown error';
        console.error('Phil-IRI comprehension level calculation failed:', {
          accuracy: value,
          error: errorMessage,
          timestamp: new Date().toISOString(),
        });
        
        // Set calculation error state for UI display
        setCalculationError(`Unable to calculate comprehension level: ${errorMessage}`);
        
        // Fall back to Frustration level as safe default
        setComprehensionLevel('Frustration');
        
        // Show user-friendly error alert with retry option
        Alert.alert(
          'Calculation Error',
          `⚠ Unable to calculate comprehension proficiency level.\n\nError: ${errorMessage}\n\nThe level has been set to "Frustration" as a safe default. You can retry the calculation or continue editing.`,
          [
            { text: 'OK', style: 'default' },
            {
              text: 'Retry',
              style: 'default',
              onPress: () => {
                // Retry the calculation
                setCalculationError(null);
                handleComprehensionAccuracyChange(text);
              }
            }
          ]
        );
      }
    } catch (error) {
      console.error('Error handling comprehension accuracy change:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      // Log error with full context
      console.error('Comprehension accuracy input error:', {
        input: text,
        error: errorMessage,
        timestamp: new Date().toISOString(),
      });
      
      // Set validation error for UI display
      setComprehensionLevel('');
      setComprehensionValidationError('An error occurred processing your input');
      
      // Set calculation error for UI display
      setCalculationError(`Input processing error: ${errorMessage}`);
    }
  };

  /**
   * Handle calculation errors gracefully with comprehensive logging and user feedback
   * Requirements: 4.1, 6.1
   */
  const handleCalculationError = (error: Error, operation: string) => {
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    // Log error with full context for debugging
    console.error(`Calculation error in ${operation}:`, {
      error: errorMessage,
      operation,
      assessmentId,
      accuracy,
      wpm,
      proficiencyLevel,
      comprehensionAccuracy,
      comprehensionLevel,
      wordDetailsCount: wordDetails?.length || 0,
      timestamp: new Date().toISOString(),
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    // Set calculation error state for UI display
    setCalculationError(`${operation} failed: ${errorMessage}`);
    
    // Display user-friendly error message with retry option
    Alert.alert(
      'Calculation Error',
      `⚠ There was an error with ${operation}.\n\nError: ${errorMessage}\n\nThe assessment data may be incomplete or corrupted. You can retry the calculation or contact support if this problem persists.`,
      [
        { text: 'OK', style: 'default' },
        { 
          text: 'Retry Calculation', 
          style: 'default',
          onPress: () => {
            // Clear error state
            setCalculationError(null);
            
            // Retry based on operation type
            if (operation.includes('metric') || operation.includes('recalculation')) {
              // Retry metric recalculation
              if (wordDetails && wordDetails.length > 0) {
                recalculateMetrics(wordDetails);
              }
            } else {
              // Retry full assessment fetch
              setLoading(true);
              fetchAssessment();
            }
          }
        },
        {
          text: 'Reload Assessment',
          style: 'default',
          onPress: () => {
            // Clear all error states
            setCalculationError(null);
            setError(null);
            
            // Reload entire assessment
            setLoading(true);
            fetchAssessment();
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading assessment results...</Text>
      </View>
    );
  }

  if (error || !assessment) {
    return (
      <View style={styles.container}>
        <ErrorDisplay 
          error={error || 'Assessment not found'} 
          onRetry={handleRetry}
          isRetrying={isRetrying}
        />
      </View>
    );
  }

  const student = assessment.students;
  const story = assessment.stories;

  // Render main content with error handling
  const renderMainContent = () => {
    try {
      return (
        <>
          {/* Header Section */}
          <View style={styles.header}>
            <Text style={styles.title}>{story?.title || 'Assessment'}</Text>
            <Text style={styles.subtitle}>
              Story Grade Level: {story?.grade_level || 'N/A'}
            </Text>
          </View>

      {/* Student Metadata Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Student Information</Text>
        <View style={styles.metadataRow}>
          <Text style={styles.metadataLabel}>Name:</Text>
          <Text style={styles.metadataValue}>
            {student ? formatStudentName(student) : 'Unknown'}
          </Text>
        </View>
        <View style={styles.metadataRow}>
          <Text style={styles.metadataLabel}>Grade:</Text>
          <Text style={styles.metadataValue}>{student?.grade_level || 'N/A'}</Text>
        </View>
        <View style={styles.metadataRow}>
          <Text style={styles.metadataLabel}>Sex:</Text>
          <Text style={styles.metadataValue}>{student?.sex || 'N/A'}</Text>
        </View>
        <View style={styles.metadataRow}>
          <Text style={styles.metadataLabel}>Language:</Text>
          <Text style={styles.metadataValue}>{assessment.language || 'N/A'}</Text>
        </View>
      </View>

      {/* Metrics Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Performance Metrics (Philippine DepEd Standards)
          {editMode && (
            <Text style={styles.realTimeIndicator}> • Live Updates</Text>
          )}
        </Text>
        {loading ? (
          <View style={styles.metricsLoading}>
            <ActivityIndicator size="small" color="#007AFF" />
            <Text style={styles.loadingText}>Calculating metrics...</Text>
          </View>
        ) : calculationError ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{calculationError}</Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => {
                setCalculationError(null);
                if (wordDetails && wordDetails.length > 0) {
                  recalculateMetrics(wordDetails);
                } else if (assessment?.word_analysis?.word_details) {
                  recalculateMetrics(assessment.word_analysis.word_details);
                }
              }}
            >
              <Text style={styles.retryButtonText}>Retry Calculation</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Reading Metrics */}
            <Text style={styles.metricsSubsectionTitle}>Reading Assessment</Text>
            <View style={styles.metricsGrid}>
              <View style={[
                styles.metricCard,
                isRecalculating && styles.metricCardRecalculating
              ]}>
                <View style={styles.readingAccuracyInputContainer}>
                  <View style={styles.readingAccuracyInputWrapper}>
                    <TextInput
                      style={styles.readingAccuracyInput}
                      value={readingAccuracyInput}
                      onChangeText={handleReadingAccuracyChange}
                      keyboardType="numeric"
                      placeholder="0.0"
                      placeholderTextColor="#999"
                      editable={editMode}
                    />
                    <Text style={styles.readingAccuracyInputSuffix}>%</Text>
                  </View>
                </View>
                <Text style={styles.metricLabel}>
                  Accuracy% (Reading)
                  {isRecalculating && (
                    <Text style={styles.recalculatingText}> (updating...)</Text>
                  )}
                </Text>
                {accuracy === 0 && !isRecalculating && (
                  <Text style={styles.calculationWarning}>
                    ⚠ Calculation needed
                  </Text>
                )}
                {benchmarkResults && accuracy > 0 && !isRecalculating && (
                  <Text style={[
                    styles.benchmarkIndicator,
                    benchmarkResults.meetsAccuracyBenchmark ? styles.benchmarkMet : styles.benchmarkNotMet
                  ]}>
                    {benchmarkResults.meetsAccuracyBenchmark ? '✓ Meets Target' : '⚠ Below Target'}
                  </Text>
                )}
              </View>
              <View style={[
                styles.metricCard,
                isRecalculating && styles.metricCardRecalculating
              ]}>
                <Text style={[
                  styles.metricValue,
                  wpm === 0 && styles.zeroValueWarning,
                  isRecalculating && styles.metricValueRecalculating
                ]}>
                  {wpm !== undefined ? wpm.toFixed(1) : '0.0'}
                </Text>
                <Text style={styles.metricLabel}>
                  WPM
                  {isRecalculating && (
                    <Text style={styles.recalculatingText}> (updating...)</Text>
                  )}
                </Text>
                {wpm === 0 && !isRecalculating && (
                  <Text style={styles.calculationWarning}>
                    ⚠ Calculation needed
                  </Text>
                )}
                {benchmarkResults && wpm > 0 && !isRecalculating && (
                  <Text style={[
                    styles.benchmarkIndicator,
                    benchmarkResults.meetsWPMBenchmark ? styles.benchmarkMet : styles.benchmarkNotMet
                  ]}>
                    {benchmarkResults.meetsWPMBenchmark ? '✓ Meets Target' : '⚠ Below Target'}
                  </Text>
                )}
              </View>
              {(proficiencyLevel || assessment.proficiency_level) && (
                <View style={styles.metricCard}>
                  <Text style={[
                    styles.metricValue,
                    styles.proficiencyText,
                    (proficiencyLevel || assessment.proficiency_level) === 'Independent' && styles.independentText,
                    (proficiencyLevel || assessment.proficiency_level) === 'Instructional' && styles.instructionalText,
                    (proficiencyLevel || assessment.proficiency_level) === 'Frustration' && styles.frustrationText,
                  ]}>
                    {proficiencyLevel || assessment.proficiency_level}
                  </Text>
                  <Text style={styles.metricLabel}>Oral Reading Level (Reading)</Text>
                </View>
              )}
            </View>

            {/* Azure Pronunciation Scores */}
            {(assessment?.pronunciation_score !== undefined || 
              assessment?.fluency_score !== undefined || 
              assessment?.completeness_score !== undefined) && (
              <View style={styles.azureScoresContainer}>
                <Text style={styles.azureScoresTitle}>Azure Pronunciation Assessment</Text>
                <View style={styles.azureScoresGrid}>
                  {assessment.pronunciation_score !== undefined && (
                    <View style={styles.azureScoreCard}>
                      <Text style={styles.azureScoreValue}>
                        {assessment.pronunciation_score.toFixed(1)}
                      </Text>
                      <Text style={styles.azureScoreLabel}>Pronunciation</Text>
                    </View>
                  )}
                  {assessment.fluency_score !== undefined && (
                    <View style={styles.azureScoreCard}>
                      <Text style={styles.azureScoreValue}>
                        {assessment.fluency_score.toFixed(1)}
                      </Text>
                      <Text style={styles.azureScoreLabel}>Fluency</Text>
                    </View>
                  )}
                  {assessment.completeness_score !== undefined && (
                    <View style={styles.azureScoreCard}>
                      <Text style={styles.azureScoreValue}>
                        {assessment.completeness_score.toFixed(1)}
                      </Text>
                      <Text style={styles.azureScoreLabel}>Completeness</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.azureScoresNote}>
                  Scores from Azure Speech Service (0-100 scale)
                </Text>
              </View>
            )}

            {/* Comprehension Metrics */}
            <View style={styles.metricsSeparator} />
            <Text style={styles.metricsSubsectionTitle}>Comprehension Assessment</Text>
            <View style={styles.comprehensionContainer}>
              <View style={styles.comprehensionInputContainer}>
                <Text style={styles.comprehensionInputLabel}>Accuracy% (Comprehension)</Text>
                <View style={[
                  styles.comprehensionInputWrapper,
                  comprehensionValidationError && styles.comprehensionInputWrapperError
                ]}>
                  <TextInput
                    style={styles.comprehensionInput}
                    value={comprehensionAccuracy !== null ? comprehensionAccuracy.toString() : ''}
                    onChangeText={handleComprehensionAccuracyChange}
                    keyboardType="numeric"
                    placeholder="Enter 0-100"
                    placeholderTextColor="#999"
                    editable={editMode}
                  />
                  <Text style={styles.comprehensionInputSuffix}>%</Text>
                </View>
                {comprehensionValidationError && (
                  <View style={styles.validationErrorContainer}>
                    <Text style={styles.validationErrorText}>⚠ {comprehensionValidationError}</Text>
                  </View>
                )}
              </View>
              {comprehensionLevel && (
                <View style={styles.comprehensionLevelContainer}>
                  <Text style={styles.comprehensionLevelLabel}>Oral Reading Level (Comprehension)</Text>
                  <Text style={[
                    styles.comprehensionLevelValue,
                    comprehensionLevel === 'Independent' && styles.independentText,
                    comprehensionLevel === 'Instructional' && styles.instructionalText,
                    comprehensionLevel === 'Frustration' && styles.frustrationText,
                  ]}>
                    {comprehensionLevel}
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
        
        {/* Philippine Standards Benchmarks */}
        {philippineStandards && (
          <View style={styles.benchmarksContainer}>
            <Text style={styles.benchmarksTitle}>Grade {assessment.students?.grade_level} DepEd Targets</Text>
            <View style={styles.benchmarksRow}>
              <Text style={styles.benchmarkText}>
                Accuracy: {philippineStandards.benchmarks.accuracy_target}%
              </Text>
              <Text style={styles.benchmarkText}>
                WPM: {philippineStandards.benchmarks.wpm_target}
              </Text>
            </View>
            <Text style={styles.fluencyDescriptor}>
              {philippineStandards.benchmarks.fluency_descriptor}
            </Text>
          </View>
        )}
      </View>

      {/* Edit Mode Controls */}
      <View style={styles.section}>
        <View style={styles.editControls}>
          <TouchableOpacity
            style={[
              styles.editButton, 
              editMode && styles.editButtonActive,
              (wordDetails.length === 0 || isSaving) && styles.editButtonDisabled
            ]}
            onPress={handleToggleEditMode}
            disabled={isSaving || wordDetails.length === 0}
          >
            <Text style={[styles.editButtonText, editMode && styles.editButtonTextActive]}>
              {editMode ? '✕ Cancel Edit' : '✎ Edit Results'}
            </Text>
          </TouchableOpacity>

          {editMode && (
            <TouchableOpacity
              style={[
                styles.saveButton, 
                (isSaving || comprehensionValidationError) && styles.saveButtonDisabled
              ]}
              onPress={handleSave}
              disabled={isSaving || !!comprehensionValidationError}
            >
              <Text style={styles.saveButtonText}>
                {isSaving ? '⏳ Saving...' : '✓ Save Changes'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        
        {wordDetails.length === 0 && (
          <Text style={styles.editDisabledHint}>
            Manual editing is not available - no word analysis data found.
          </Text>
        )}
        
        {editMode && wordDetails.length > 0 && (
          <View style={styles.editModeInfo}>
            <Text style={styles.editHint}>
              📝 You are now in edit mode. Tap any word to change its status.
            </Text>
            <Text style={styles.editCycleHint}>
              Status cycle: Correct (green) → Omitted (gray) → Mispronounced (orange)
            </Text>
            <Text style={styles.editMetricsHint}>
              📊 Accuracy and WPM will update automatically as you edit.
            </Text>
          </View>
        )}
        
        {/* Edit History Toggle */}
        {assessment?.manually_edited && editHistory.length > 0 && (
          <TouchableOpacity
            style={styles.historyToggle}
            onPress={() => setShowEditHistory(!showEditHistory)}
          >
            <Text style={styles.historyToggleText}>
              {showEditHistory ? '▼ Hide Edit History' : '▶ Show Edit History'} ({editHistory.length})
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Edit History Display */}
      {showEditHistory && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Edit History & Audit Trail</Text>
          {loadingEditHistory ? (
            <ActivityIndicator size="small" color="#007AFF" />
          ) : editHistory.length > 0 ? (
            <View style={styles.historyContainer}>
              {editHistory.map((entry, index) => (
                <View key={index} style={styles.historyEntry}>
                  <Text style={styles.historyText}>
                    Word {entry.word_index + 1}: {entry.old_status} → {entry.new_status}
                  </Text>
                  <Text style={styles.historyTimestamp}>
                    {new Date(entry.timestamp).toLocaleString()}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.noHistoryText}>No edit history available</Text>
          )}
        </View>
      )}

      {/* Color Legend */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Color Legend</Text>
        <View style={styles.legendContainer}>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: getWordColor('correct') }]} />
            <Text style={styles.legendText}>Correct</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: getWordColor('omission') }]} />
            <Text style={styles.legendText}>Omitted (Not Spoken)</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: getWordColor('mispronunciation') }]} />
            <Text style={styles.legendText}>Mispronounced</Text>
          </View>
        </View>
        <Text style={styles.legendNote}>
          Azure detects pronunciation errors at the phoneme level for accurate assessment.
        </Text>
      </View>

      {/* Word Analysis */}
      {wordDetails && wordDetails.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Word Analysis
            {editMode && (
              <Text style={styles.editModeIndicator}> (Edit Mode)</Text>
            )}
          </Text>
          {editMode && (
            <Text style={styles.editInstructions}>
              Tap any word to cycle through: Correct → Omitted → Mispronounced
            </Text>
          )}
          <View style={styles.wordContainer}>
            {wordDetails.map((wordDetail: WordDetail, index: number) => (
              <TouchableOpacity
                key={`word-${index}-${wordDetail.word}-${wordDetail.status}`}
                style={[
                  styles.word,
                  { backgroundColor: getWordColor(wordDetail.status) },
                  editMode && styles.wordEditable,
                  wordDetail.manually_edited && styles.wordManuallyEdited,
                  // Add visual feedback for status changes
                  wordDetail.manually_edited && wordDetail.original_status !== wordDetail.status && styles.wordStatusChanged,
                ]}
                onPress={() => handleWordClick(index)}
                activeOpacity={editMode ? 0.7 : 1}
                disabled={!editMode}
              >
                <Text style={[
                  styles.wordText,
                  editMode && styles.wordTextEditable
                ]}>
                  {wordDetail.word}
                </Text>
                {wordDetail.manually_edited && (
                  <View style={styles.editedIndicator}>
                    <Text style={styles.editedIndicatorText}>✎</Text>
                  </View>
                )}
                {editMode && (
                  <View style={styles.editableIndicator} />
                )}
                {/* Show original status for manually edited words */}
                {wordDetail.manually_edited && wordDetail.original_status && wordDetail.original_status !== wordDetail.status && (
                  <View style={styles.originalStatusIndicator}>
                    <Text style={styles.originalStatusText}>
                      was: {wordDetail.original_status}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
          {wordDetails.length === 0 && (
            <Text style={styles.noWordsText}>
              No word analysis available. Manual editing is not possible.
            </Text>
          )}
        </View>
      )}

          {/* Done Button */}
          <TouchableOpacity
            style={styles.doneButton}
            onPress={() => navigation.navigate('TeacherDashboard')}
          >
            <Text style={styles.doneButtonText}>Done</Text>
          </TouchableOpacity>
        </>
      );
    } catch (error) {
      console.error('Error rendering assessment results:', error);
      return (
        <View style={styles.section}>
          <ErrorDisplay 
            error="There was an error displaying the assessment results. The data may be corrupted." 
            onRetry={() => {
              setLoading(true);
              fetchAssessment();
            }}
            isRetrying={isRetrying}
          />
        </View>
      );
    }
  };

  return (
    <ScrollView style={styles.container}>
      {renderMainContent()}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 40,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.9,
  },
  section: {
    backgroundColor: '#fff',
    marginTop: 12,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  metadataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  metadataLabel: {
    fontSize: 16,
    color: '#666',
  },
  metadataValue: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  metricsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
  },
  metricCard: {
    alignItems: 'center',
    minWidth: 110,
    marginVertical: 10,
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  metricValue: {
    fontSize: 34,
    fontWeight: '700',
    color: '#007AFF',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  metricLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  proficiencyText: {
    fontSize: 20,
  },
  independentText: {
    color: '#34C759',
  },
  instructionalText: {
    color: '#FF9500',
  },
  frustrationText: {
    color: '#FF3B30',
  },
  doneButton: {
    backgroundColor: '#007AFF',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
    marginHorizontal: 8,
  },
  legendColor: {
    width: 20,
    height: 20,
    borderRadius: 4,
    marginRight: 8,
  },
  legendText: {
    fontSize: 14,
    color: '#333',
  },
  wordContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  word: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    margin: 4,
    borderRadius: 4,
    position: 'relative',
  },
  wordEditable: {
    borderWidth: 2,
    borderColor: '#FFD700',
    borderStyle: 'dashed',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  wordManuallyEdited: {
    borderWidth: 2,
    borderColor: '#FF6B35',
    borderStyle: 'solid',
  },
  wordStatusChanged: {
    shadowColor: '#FF6B35',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 4,
  },
  wordText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  wordTextEditable: {
    fontWeight: '600',
  },
  editedIndicator: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FF6B35',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editedIndicatorText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  editableIndicator: {
    position: 'absolute',
    bottom: -2,
    left: 2,
    right: 2,
    height: 2,
    backgroundColor: '#FFD700',
    borderRadius: 1,
  },
  originalStatusIndicator: {
    position: 'absolute',
    bottom: -16,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  originalStatusText: {
    color: '#fff',
    fontSize: 8,
    textAlign: 'center',
    fontWeight: '500',
  },
  editModeIndicator: {
    color: '#FF9500',
    fontSize: 14,
    fontWeight: '600',
  },
  editInstructions: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
    marginBottom: 12,
    textAlign: 'center',
    backgroundColor: '#FFF9E6',
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  noWordsText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
    padding: 20,
  },
  editControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 8,
  },
  editButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginRight: 8,
  },
  editButtonActive: {
    backgroundColor: '#FF9500',
  },
  editButtonDisabled: {
    backgroundColor: '#CCC',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  editButtonTextActive: {
    color: '#fff',
  },
  saveButton: {
    flex: 1,
    backgroundColor: '#34C759',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#999',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  editModeInfo: {
    backgroundColor: '#FFF9E6',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  editHint: {
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 6,
  },
  editCycleHint: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    marginBottom: 6,
  },
  editMetricsHint: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
  },
  editDisabledHint: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: 8,
    padding: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 6,
  },
  benchmarkIndicator: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  benchmarkMet: {
    color: '#34C759',
  },
  benchmarkNotMet: {
    color: '#FF9500',
  },
  benchmarksContainer: {
    marginTop: 16,
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  benchmarksTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  benchmarksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  benchmarkText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  fluencyDescriptor: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  historyToggle: {
    marginTop: 12,
    padding: 8,
    backgroundColor: '#f0f0f0',
    borderRadius: 6,
    alignItems: 'center',
  },
  historyToggleText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  historyContainer: {
    marginTop: 8,
  },
  historyEntry: {
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 6,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
  },
  historyText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  historyTimestamp: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  noHistoryText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    fontStyle: 'italic',
    padding: 16,
  },
  metricsLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  zeroValueWarning: {
    color: '#FF9500',
  },
  calculationWarning: {
    fontSize: 11,
    color: '#FF9500',
    fontWeight: '500',
    marginTop: 2,
  },
  errorContainer: {
    padding: 16,
    backgroundColor: '#FFF3F3',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FFB3B3',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#D32F2F',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  realTimeIndicator: {
    color: '#34C759',
    fontSize: 14,
    fontWeight: '500',
  },
  metricCardRecalculating: {
    backgroundColor: '#FFF9E6',
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  metricValueRecalculating: {
    opacity: 0.7,
  },
  recalculatingText: {
    fontSize: 11,
    color: '#FF9500',
    fontStyle: 'italic',
  },
  metricsSubsectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#007AFF',
    marginTop: 12,
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: '#007AFF',
    letterSpacing: 0.5,
  },
  metricsSeparator: {
    height: 2,
    backgroundColor: '#007AFF',
    marginVertical: 20,
    opacity: 0.3,
  },
  comprehensionContainer: {
    marginTop: 8,
    backgroundColor: '#F8FBFF',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D0E4FF',
  },
  comprehensionInputContainer: {
    marginBottom: 16,
  },
  comprehensionInputLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  comprehensionInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#007AFF',
    borderRadius: 10,
    backgroundColor: '#FFF',
    paddingHorizontal: 14,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  comprehensionInputWrapperError: {
    borderColor: '#FF3B30',
    borderWidth: 2,
    backgroundColor: '#FFF5F5',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  comprehensionInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
    color: '#007AFF',
    paddingVertical: 14,
  },
  comprehensionInputSuffix: {
    fontSize: 20,
    fontWeight: '700',
    color: '#666',
    marginLeft: 6,
  },
  comprehensionLevelContainer: {
    backgroundColor: '#FFF',
    padding: 18,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#007AFF',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  comprehensionLevelLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  comprehensionLevelValue: {
    fontSize: 26,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  readingAccuracyInputContainer: {
    marginBottom: 10,
  },
  readingAccuracyInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#007AFF',
    borderRadius: 10,
    backgroundColor: '#FFF',
    paddingHorizontal: 10,
    minWidth: 110,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  readingAccuracyInput: {
    fontSize: 30,
    fontWeight: '700',
    color: '#007AFF',
    paddingVertical: 6,
    textAlign: 'center',
    minWidth: 70,
    letterSpacing: 0.5,
  },
  readingAccuracyInputSuffix: {
    fontSize: 30,
    fontWeight: '700',
    color: '#666',
    marginLeft: 4,
  },
  validationErrorContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#FFF5F5',
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FF3B30',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  validationErrorText: {
    fontSize: 13,
    color: '#D32F2F',
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  azureScoresContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#F0F8FF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#B0D4FF',
  },
  azureScoresTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0066CC',
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  azureScoresGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    flexWrap: 'wrap',
  },
  azureScoreCard: {
    alignItems: 'center',
    marginVertical: 8,
    marginHorizontal: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D0E4FF',
    minWidth: 90,
    shadowColor: '#0066CC',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  azureScoreValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0066CC',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  azureScoreLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  azureScoresNote: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 12,
  },
  legendNote: {
    fontSize: 12,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: 12,
    paddingHorizontal: 16,
  },
});

export default AssessmentResultsScreen;
