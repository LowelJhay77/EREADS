import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { Student } from '../types/student';
import { Story } from '../api/storiesApi';
import { getStudentsByTeacher, canStudentTakeAssessment } from '../api/studentApi';
import { getCombinedStories } from '../api/storiesApi';
import { checkSession } from '../api/authApi';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';
import ErrorDisplay from '../components/ErrorDisplay';

type StartAssessmentScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'StartAssessment'
>;

export default function StartAssessmentScreen() {
  const navigation = useNavigation<StartAssessmentScreenNavigationProp>();
  const { isOffline } = useNetworkStatus();
  
  const [students, setStudents] = useState<Student[]>([]);
  const [allStories, setAllStories] = useState<Story[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedLanguage, setSelectedLanguage] = useState<string>('English');
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Get unique grades from students, ensuring proper sorting for Grade 1
  const grades = [...new Set(students.map(s => s.grade_level))]
    .sort((a, b) => {
      // Handle numeric grades (1, 2, 3, etc.) and special grades (K, etc.)
      const numA = parseInt(a);
      const numB = parseInt(b);
      
      // If both are numbers, sort numerically
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA - numB;
      }
      
      // If one is a number and one isn't, number comes after non-number
      if (!isNaN(numA) && isNaN(numB)) {
        return 1;
      }
      if (isNaN(numA) && !isNaN(numB)) {
        return -1;
      }
      
      // If neither is a number, sort alphabetically
      return a.localeCompare(b);
    });
  const languages = ['English', 'Filipino', 'Cebuano'];

  useEffect(() => {
    fetchStudentsAndStories();
  }, []);

  const fetchStudentsAndStories = async () => {
    try {
      const { user, error: sessionError } = await checkSession();
      if (sessionError || !user) {
        setError('No active session');
        setLoading(false);
        return;
      }

      // Fetch students
      const { students: fetchedStudents, error: studentsError } = await getStudentsByTeacher(user.id);
      if (studentsError) {
        const { userMessage } = analyzeError(studentsError);
        setError(userMessage);
        setLoading(false);
        return;
      }

      setStudents(fetchedStudents);

      // Fetch combined stories (global + custom)
      const { stories: fetchedStories, error: storiesError } = await getCombinedStories(user.id);
      if (storiesError) {
        const { userMessage } = analyzeError(storiesError);
        Alert.alert('Warning', `Failed to load stories: ${userMessage}`);
        setAllStories([]);
      } else {
        setAllStories(fetchedStories);
      }

      setError(null);
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      setError(userMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleStartAssessment = async () => {
    if (!selectedStudent || !selectedStory || !selectedGrade) {
      Alert.alert('Missing Selection', 'Please select a grade level, student, and story.');
      return;
    }

    // Validate that selected student's grade matches selected grade
    if (selectedStudent.grade_level !== selectedGrade) {
      Alert.alert(
        'Grade Mismatch',
        `Selected student is in Grade ${selectedStudent.grade_level}, but Grade ${selectedGrade} was selected. Please ensure the grade selection matches the student's grade level.`
      );
      return;
    }

    // Validate that selected story's grade matches selected grade
    if (selectedStory.grade_level !== selectedGrade) {
      Alert.alert(
        'Grade Mismatch',
        `Selected story is for Grade ${selectedStory.grade_level}, but Grade ${selectedGrade} was selected. Please ensure the story matches the selected grade level.`
      );
      return;
    }

    // Check if student can take assessment (Done status check)
    const { canTake, error } = await canStudentTakeAssessment(selectedStudent.id);
    
    if (error) {
      Alert.alert('Error', 'Failed to verify student status. Please try again.');
      return;
    }
    
    if (!canTake) {
      Alert.alert(
        'Assessment Completed',
        'This student has already completed an assessment. To allow a retake, please delete their existing assessment record from the Records screen.',
        [{ text: 'OK' }]
      );
      return;
    }

    navigation.navigate('Assessment', {
      studentId: selectedStudent.id,
      studentName: `${selectedStudent.first_name} ${selectedStudent.last_name}`,
      story: selectedStory,
    });
  };

  // Filter students by selected grade
  const filteredStudents = selectedGrade 
    ? students.filter(s => s.grade_level === selectedGrade)
    : students;

  // Filter stories by selected grade and language
  const filteredStories = allStories.filter(story => {
    // Ensure story is active
    if (story.is_active === false) {
      return false;
    }
    
    // Grade must match exactly when grade is selected
    const matchesGrade = !selectedGrade || story.grade_level === selectedGrade;
    
    // Language must match exactly when language is selected
    const matchesLanguage = !selectedLanguage || story.language === selectedLanguage;
    
    return matchesGrade && matchesLanguage;
  });

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading students...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <ErrorDisplay
        error={error}
        onRetry={fetchStudentsAndStories}
        showRetry={!isOffline}
      />
    );
  }

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}
      
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Start Assessment</Text>
          <Text style={styles.subtitle}>Select grade, language, student, and story</Text>
        </View>

        {/* Step 1: Grade Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>1. Select Grade Level</Text>
          {grades.length === 0 ? (
            <Text style={styles.noGradesText}>
              No students available. Please add students first to see grade levels.
            </Text>
          ) : (
            <View style={styles.optionsGrid}>
              {grades.map(grade => (
                <TouchableOpacity
                  key={grade}
                  style={[
                    styles.optionButton,
                    selectedGrade === grade && styles.optionButtonSelected,
                  ]}
                  onPress={() => {
                    setSelectedGrade(grade);
                    setSelectedStudent(null);
                    setSelectedStory(null);
                  }}
                >
                  <Text
                    style={[
                      styles.optionButtonText,
                      selectedGrade === grade && styles.optionButtonTextSelected,
                    ]}
                  >
                    Grade {grade}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Step 2: Language Selection */}
        {selectedGrade && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>2. Select Language</Text>
            <View style={styles.optionsGrid}>
              {languages.map(language => (
                <TouchableOpacity
                  key={language}
                  style={[
                    styles.optionButton,
                    selectedLanguage === language && styles.optionButtonSelected,
                  ]}
                  onPress={() => {
                    setSelectedLanguage(language);
                    setSelectedStory(null);
                  }}
                >
                  <Text
                    style={[
                      styles.optionButtonText,
                      selectedLanguage === language && styles.optionButtonTextSelected,
                    ]}
                  >
                    {language}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Step 3: Student Selection */}
        {selectedGrade && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              3. Select Student ({filteredStudents.length} available)
            </Text>
            <View style={styles.studentsList}>
              {filteredStudents.map(student => (
                <TouchableOpacity
                  key={student.id}
                  style={[
                    styles.studentCard,
                    selectedStudent?.id === student.id && styles.studentCardSelected,
                  ]}
                  onPress={() => setSelectedStudent(student)}
                >
                  <Text style={styles.studentName}>
                    {student.first_name} {student.last_name}
                  </Text>
                  <Text style={styles.studentDetails}>
                    {student.external_id} • Grade {student.grade_level}
                    {student.section && ` • ${student.section}`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Step 4: Story Selection */}
        {selectedGrade && selectedLanguage && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              4. Select Story ({filteredStories.length} available)
            </Text>
            {filteredStories.length === 0 ? (
              <Text style={styles.noStoriesText}>
                No stories available for Grade {selectedGrade} in {selectedLanguage}
              </Text>
            ) : (
              <View style={styles.storiesList}>
                {filteredStories.map(story => (
                  <TouchableOpacity
                    key={story.id}
                    style={[
                      styles.storyCard,
                      selectedStory?.id === story.id && styles.storyCardSelected,
                    ]}
                    onPress={() => setSelectedStory(story)}
                  >
                    <View style={styles.storyHeader}>
                      <Text style={styles.storyTitle}>{story.title}</Text>
                      {story.is_global ? (
                        <View style={styles.globalBadge}>
                          <Text style={styles.globalBadgeText}>Global</Text>
                        </View>
                      ) : story.is_custom ? (
                        <View style={styles.customBadge}>
                          <Text style={styles.customBadgeText}>Custom</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.storyDetails}>
                      {story.word_count} words • {story.language}
                    </Text>
                    <Text style={styles.storyPreview} numberOfLines={2}>
                      {story.content}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Start Assessment Button */}
        {selectedStudent && selectedStory && (
          <View style={styles.startSection}>
            <TouchableOpacity
              style={styles.startButton}
              onPress={handleStartAssessment}
            >
              <Text style={styles.startButtonText}>Start Assessment</Text>
            </TouchableOpacity>
            <Text style={styles.selectionSummary}>
              {selectedStudent.first_name} {selectedStudent.last_name} will read "{selectedStory.title}"
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  content: {
    flex: 1,
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  section: {
    backgroundColor: '#fff',
    marginTop: 12,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  optionButtonSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  optionButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  optionButtonTextSelected: {
    color: '#2563eb',
  },
  studentsList: {
    gap: 8,
  },
  studentCard: {
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  studentCardSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  studentName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  studentDetails: {
    fontSize: 13,
    color: '#6b7280',
  },
  loader: {
    marginVertical: 20,
  },
  noStoriesText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    padding: 20,
    fontStyle: 'italic',
  },
  noGradesText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    padding: 20,
    fontStyle: 'italic',
  },
  storiesList: {
    gap: 8,
  },
  storyCard: {
    backgroundColor: '#f9fafb',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  storyCardSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  storyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  storyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
  },
  globalBadge: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  globalBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2563eb',
  },
  customBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  customBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#d97706',
  },
  storyDetails: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 6,
  },
  storyPreview: {
    fontSize: 13,
    color: '#4b5563',
    lineHeight: 18,
  },
  startSection: {
    backgroundColor: '#fff',
    marginTop: 12,
    padding: 20,
    alignItems: 'center',
  },
  startButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  startButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  selectionSummary: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
  },
});
