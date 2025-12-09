import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../types/navigation';
import { Assessment } from '../types/assessment';
import { getAssessmentsByStudent } from '../api/assessmentApi';
import { getStudentsByTeacher } from '../api/studentApi';
import { Student } from '../types/student';
import AnalyticsChart from '../components/AnalyticsChart';
import { supabase } from '../api/supabaseClient';

type AnalyticsScreenNavigationProp = StackNavigationProp<RootStackParamList, 'Analytics'>;

interface Props {
  navigation: AnalyticsScreenNavigationProp;
}

const AnalyticsScreen: React.FC<Props> = ({ navigation }) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStudents();
  }, []);

  useEffect(() => {
    if (selectedStudent) {
      fetchAssessments(selectedStudent.id);
    }
  }, [selectedStudent]);

  const fetchStudents = async () => {
    try {
      setError(null);
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        setError('User not authenticated');
        setLoading(false);
        return;
      }

      const { students: data, error: fetchError } = await getStudentsByTeacher(user.id);
      
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setStudents(data);
        if (data.length > 0 && !selectedStudent) {
          setSelectedStudent(data[0]);
        }
      }
    } catch (err) {
      setError('Failed to load students');
    } finally {
      setLoading(false);
    }
  };

  const fetchAssessments = async (studentId: string) => {
    try {
      setError(null);
      const { assessments: data, error: fetchError } = await getAssessmentsByStudent(studentId);
      
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setAssessments(data);
      }
    } catch (err) {
      setError('Failed to load assessments');
    } finally {
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (selectedStudent) {
      fetchAssessments(selectedStudent.id);
    }
  };

  const handleStudentSelect = (student: Student) => {
    setSelectedStudent(student);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading analytics...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchStudents}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (students.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>No students found</Text>
        <Text style={styles.emptySubtext}>Add students to view analytics</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Student selector */}
      <View style={styles.studentSelector}>
        <Text style={styles.selectorLabel}>Select Student:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {students.map((student) => (
            <TouchableOpacity
              key={student.id}
              style={[
                styles.studentChip,
                selectedStudent?.id === student.id && styles.studentChipSelected,
              ]}
              onPress={() => handleStudentSelect(student)}
            >
              <Text
                style={[
                  styles.studentChipText,
                  selectedStudent?.id === student.id && styles.studentChipTextSelected,
                ]}
              >
                {student.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Analytics content */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {selectedStudent && (
          <>
            <View style={styles.header}>
              <Text style={styles.studentName}>{selectedStudent.name}</Text>
              <Text style={styles.studentInfo}>
                {selectedStudent.year_level} • {selectedStudent.section || 'No section'}
              </Text>
            </View>

            {assessments.length === 0 ? (
              <View style={styles.emptyAssessmentsContainer}>
                <Text style={styles.emptyAssessmentsText}>No assessments yet</Text>
                <Text style={styles.emptyAssessmentsSubtext}>
                  Complete assessments to see performance trends
                </Text>
              </View>
            ) : (
              <>
                {/* Summary statistics */}
                <View style={styles.summaryContainer}>
                  <Text style={styles.summaryTitle}>Overall Performance</Text>
                  <View style={styles.summaryGrid}>
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryLabel}>Total Assessments</Text>
                      <Text style={styles.summaryValue}>{assessments.length}</Text>
                    </View>
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryLabel}>Avg Accuracy</Text>
                      <Text style={styles.summaryValue}>
                        {(
                          assessments.reduce((sum, a) => sum + a.accuracy, 0) / assessments.length
                        ).toFixed(1)}
                        %
                      </Text>
                    </View>
                    <View style={styles.summaryCard}>
                      <Text style={styles.summaryLabel}>Avg WPM</Text>
                      <Text style={styles.summaryValue}>
                        {Math.round(
                          assessments.reduce((sum, a) => sum + a.words_per_minute, 0) /
                            assessments.length
                        )}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Charts */}
                <AnalyticsChart assessments={assessments} metric="accuracy" />
                <AnalyticsChart assessments={assessments} metric="wpm" />

                {/* Recent assessments */}
                <View style={styles.recentContainer}>
                  <Text style={styles.recentTitle}>Recent Assessments</Text>
                  {assessments.slice(0, 5).map((assessment) => (
                    <View key={assessment.id} style={styles.recentCard}>
                      <View style={styles.recentHeader}>
                        <Text style={styles.recentStory}>{assessment.story_title}</Text>
                        <Text style={styles.recentDate}>
                          {new Date(assessment.created_at).toLocaleDateString()}
                        </Text>
                      </View>
                      <View style={styles.recentMetrics}>
                        <Text style={styles.recentMetric}>
                          Accuracy: {assessment.accuracy.toFixed(1)}%
                        </Text>
                        <Text style={styles.recentMetric}>WPM: {assessment.words_per_minute}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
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
  },
  studentSelector: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  selectorLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  studentChip: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  studentChipSelected: {
    backgroundColor: '#007AFF',
  },
  studentChipText: {
    fontSize: 14,
    color: '#333',
  },
  studentChipTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    marginBottom: 20,
  },
  studentName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  studentInfo: {
    fontSize: 16,
    color: '#666',
  },
  summaryContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryCard: {
    flex: 1,
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginHorizontal: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
    textAlign: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#007AFF',
  },
  recentContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  recentTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 12,
  },
  recentCard: {
    padding: 12,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    marginBottom: 8,
  },
  recentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  recentStory: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  recentDate: {
    fontSize: 12,
    color: '#666',
  },
  recentMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  recentMetric: {
    fontSize: 12,
    color: '#666',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    fontSize: 16,
    color: '#FF3B30',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  emptyAssessmentsContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyAssessmentsText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  emptyAssessmentsSubtext: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
});

export default AnalyticsScreen;
