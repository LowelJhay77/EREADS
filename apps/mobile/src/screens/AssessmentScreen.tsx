import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import StoryDisplay from '../components/StoryDisplay';
import RecordingControls from '../components/RecordingControls';
import { createAssessment } from '../api/assessmentApi';
import { processAudioRecording, AudioProcessingError, AudioProcessingErrorType } from '../utils/assessmentHelpers';
import { getCurrentUser } from '../api/authApi';
import { analyzeError } from '../utils/networkHelpers';
import { supabase } from '../api/supabaseClient';

type AssessmentScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'Assessment'
>;

type AssessmentScreenRouteProp = RouteProp<TeacherStackParamList, 'Assessment'>;

interface AssessmentScreenProps {
  navigation: AssessmentScreenNavigationProp;
  route: AssessmentScreenRouteProp;
}

export default function AssessmentScreen({ navigation, route }: AssessmentScreenProps) {
  const { studentId, studentName, story } = route.params;

  const [processing, setProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState('Processing assessment...');

  // Validate that story was passed
  useEffect(() => {
    if (!story) {
      Alert.alert(
        'Error',
        'No story selected. Please go back and select a story.',
        [
          {
            text: 'Go Back',
            onPress: () => navigation.goBack(),
          },
        ]
      );
    }
  }, [story, navigation]);

  const handleRecordingComplete = async (uri: string, duration: number) => {
    if (!story) {
      Alert.alert('Error', 'No story selected');
      return;
    }

    try {
      setProcessing(true);
      setProcessingMessage('Analyzing speech...');

      // Process the audio recording (production mode only)
      const { wordAnalysis, accuracy, wordsPerMinute, transcribedText } = await processAudioRecording(
        uri,
        story.content,
        duration
      );

      setProcessingMessage('Saving assessment...');

      // Get current user ID
      const { user, error: userError } = await getCurrentUser();
      if (userError || !user) {
        Alert.alert('Error', 'Failed to get user information');
        return;
      }

      // Get student's grade level for proper scoring
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('grade_level')
        .eq('id', studentId)
        .single();

      if (studentError) {
        console.warn('Could not fetch student grade level:', studentError);
      }

      const studentGradeLevel = studentData?.grade_level || story.grade_level;

      // Ensure grade-specific scoring is applied
      if (studentGradeLevel !== story.grade_level) {
        console.warn(`Grade mismatch: Student is Grade ${studentGradeLevel}, Story is Grade ${story.grade_level}`);
      }

      // Save assessment to database with proper grade level
      const { assessment, error } = await createAssessment({
        student_id: studentId,
        student_name: studentName,
        story_id: story.id,
        story_title: story.title,
        story_content: story.content,
        grade_level: studentGradeLevel, // Use student's grade level for scoring
        language: story.language,
        accuracy,
        words_per_minute: wordsPerMinute,
        duration,
        word_analysis: wordAnalysis,
        transcribed_text: transcribedText,  // Store transcribed text for debugging
        user_id: user.id,
      });

      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
        console.error('Error saving assessment:', error);
        return;
      }

      if (!assessment || !assessment.id) {
        Alert.alert('Error', 'Assessment was saved but ID is missing');
        return;
      }

      // Show success message with results
      Alert.alert(
        'Assessment Complete',
        `Accuracy: ${accuracy.toFixed(1)}%\nWords per Minute: ${wordsPerMinute.toFixed(0)}`,
        [
          {
            text: 'View Results',
            onPress: () => {
              navigation.navigate('AssessmentResults', { assessmentId: assessment.id });
            },
          },
          {
            text: 'Done',
            onPress: () => {
              navigation.goBack();
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error processing assessment:', error);
      
      // Handle AudioProcessingError with specific error types
      if (error instanceof AudioProcessingError) {
        handleAudioProcessingError(error, uri, duration);
      } else {
        // Generic error fallback
        Alert.alert('Error', 'Failed to process assessment. Please try again.');
      }
    } finally {
      setProcessing(false);
      setProcessingMessage('Processing assessment...');
    }
  };

  const handleAudioProcessingError = (
    error: AudioProcessingError,
    audioUri: string,
    duration: number
  ) => {
    switch (error.type) {
      case AudioProcessingErrorType.NETWORK_ERROR:
        Alert.alert(
          'No Internet Connection',
          error.userMessage,
          [
            {
              text: 'Retry',
              onPress: () => handleRecordingComplete(audioUri, duration),
            },
            {
              text: 'Cancel',
              style: 'cancel',
            },
          ]
        );
        break;

      case AudioProcessingErrorType.API_KEY_ERROR:
        Alert.alert(
          'Configuration Error',
          error.userMessage,
          [{ text: 'OK' }]
        );
        break;

      case AudioProcessingErrorType.TRANSCRIPTION_ERROR:
        Alert.alert(
          'Analysis Failed',
          error.userMessage,
          [
            {
              text: 'Try Again',
              onPress: () => handleRecordingComplete(audioUri, duration),
            },
            {
              text: 'Cancel',
              style: 'cancel',
            },
          ]
        );
        break;

      case AudioProcessingErrorType.TIMEOUT_ERROR:
        Alert.alert(
          'Analysis Timeout',
          error.userMessage,
          [
            {
              text: 'Retry',
              onPress: () => handleRecordingComplete(audioUri, duration),
            },
            {
              text: 'Cancel',
              style: 'cancel',
            },
          ]
        );
        break;

      case AudioProcessingErrorType.FILE_READ_ERROR:
        Alert.alert(
          'File Error',
          error.userMessage,
          [{ text: 'OK' }]
        );
        break;

      case AudioProcessingErrorType.UNKNOWN_ERROR:
      default:
        Alert.alert(
          'Error',
          error.userMessage,
          [
            {
              text: 'Retry',
              onPress: () => handleRecordingComplete(audioUri, duration),
            },
            {
              text: 'Cancel',
              style: 'cancel',
            },
          ]
        );
        break;
    }
  };

  if (!story) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {processing && (
        <View style={styles.processingOverlay}>
          <View style={styles.processingContainer}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.processingText}>{processingMessage}</Text>
          </View>
        </View>
      )}

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Student Info */}
        <View style={styles.studentInfo}>
          <Text style={styles.studentLabel}>Student:</Text>
          <Text style={styles.studentName}>{studentName}</Text>
        </View>

        {/* Story Display */}
        <View style={styles.storyContainer}>
          <Text style={styles.sectionTitle}>Story:</Text>
          <StoryDisplay story={story} showMetadata={true} />
        </View>

        {/* Recording Controls */}
        <View style={styles.recordingContainer}>
          <Text style={styles.sectionTitle}>Recording:</Text>
          <RecordingControls
            onRecordingComplete={handleRecordingComplete}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    padding: 20,
  },
  scrollView: {
    flex: 1,
  },
  studentInfo: {
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  studentLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  studentName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  storyContainer: {
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 16,
  },
  recordingContainer: {
    backgroundColor: '#fff',
    padding: 16,
    marginBottom: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  processingContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  processingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#1f2937',
    fontWeight: '600',
  },
});

