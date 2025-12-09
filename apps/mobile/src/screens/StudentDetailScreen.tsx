import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { Student } from '../types/student';
import { getStudentById, formatStudentName } from '../api/studentApi';
import { softDeleteStudentWithAudit } from '../api/trashService';
import { useAuth } from '../contexts/AuthContext';
import { analyzeError } from '../utils/networkHelpers';

import ErrorDisplay from '../components/ErrorDisplay';
import ConfirmationDialog from '../components/ConfirmationDialog';

type StudentDetailScreenNavigationProp = StackNavigationProp<TeacherStackParamList, 'StudentDetail'>;
type StudentDetailScreenRouteProp = RouteProp<TeacherStackParamList, 'StudentDetail'>;

interface StudentDetailScreenProps {
  navigation: StudentDetailScreenNavigationProp;
  route: StudentDetailScreenRouteProp;
}

export default function StudentDetailScreen({ navigation, route }: StudentDetailScreenProps) {
  const { studentId } = route.params;
  const { user, session } = useAuth();
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);

  const fetchStudent = async () => {
    try {
      const { student: fetchedStudent, error: fetchError } = await getStudentById(studentId);

      if (fetchError) {
        const { userMessage } = analyzeError(fetchError);
        setError(userMessage);
      } else if (fetchedStudent) {
        setStudent(fetchedStudent);
        setError(null);
      } else {
        setError('Student not found');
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

  useEffect(() => {
    fetchStudent();
  }, [studentId]);

  const handleRetry = () => {
    setIsRetrying(true);
    setError(null);
    fetchStudent();
  };

  const handleEdit = () => {
    if (!student) return;
    
    // Navigate to EditStudent screen with student ID
    navigation.navigate('EditStudent', { studentId: student.id });
  };

  const handleDelete = () => {
    if (!student) return;
    setShowDeleteConfirmation(true);
  };

  const confirmDelete = async () => {
    if (!student) return;

    setShowDeleteConfirmation(false);
    setIsDeleting(true);

    try {
      // Check if user is authenticated
      if (!user || !session) {
        Alert.alert('Error', 'No active session');
        setIsDeleting(false);
        return;
      }

      // Use soft delete with audit trail
      const { error: deleteError } = await softDeleteStudentWithAudit(student.id);

      if (deleteError) {
        const { userMessage } = analyzeError(deleteError);
        Alert.alert('Error', userMessage);
        setIsDeleting(false);
      } else {
        // Show success message and navigate back
        Alert.alert(
          'Student Moved to Trash',
          `${formatStudentName(student)} has been moved to trash. You can restore it from the Trash screen if needed.`,
          [
            {
              text: 'OK',
              onPress: () => navigation.navigate('StudentList'),
            },
          ]
        );
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
      setIsDeleting(false);
    }
  };

  const cancelDelete = () => {
    setShowDeleteConfirmation(false);
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading student details...</Text>
      </View>
    );
  }

  if (error || !student) {
    return (
      <View style={styles.container}>
        <ErrorDisplay 
          error={error || 'Student not found'} 
          onRetry={handleRetry}
          isRetrying={isRetrying}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Student Header */}
        <View style={styles.header}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>
              {student.first_name.charAt(0)}{student.last_name.charAt(0)}
            </Text>
          </View>
          <Text style={styles.studentName}>
            {formatStudentName(student)}
          </Text>
          <Text style={styles.studentId}>ID: {student.external_id}</Text>
        </View>

        {/* Student Information */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Student Information</Text>
          
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>First Name</Text>
            <Text style={styles.infoValue}>{student.first_name}</Text>
          </View>

          {student.middle_initial && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Middle Initial</Text>
              <Text style={styles.infoValue}>{student.middle_initial}</Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Last Name</Text>
            <Text style={styles.infoValue}>{student.last_name}</Text>
          </View>

          {student.suffix && (
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Suffix</Text>
              <Text style={styles.infoValue}>{student.suffix}</Text>
            </View>
          )}

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Student ID</Text>
            <Text style={styles.infoValue}>{student.external_id}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Grade Level</Text>
            <Text style={styles.infoValue}>Grade {student.grade_level}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Section</Text>
            <Text style={styles.infoValue}>{student.section}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Age</Text>
            <Text style={styles.infoValue}>{student.age} years old</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Sex/Gender</Text>
            <Text style={styles.infoValue}>{student.sex}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Created</Text>
            <Text style={styles.infoValue}>
              {new Date(student.created_at).toLocaleDateString()}
            </Text>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={handleEdit}
            disabled={isDeleting}
          >
            <Text style={styles.editButtonText}>✏️ Edit Student</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.deleteButton, isDeleting && styles.deleteButtonDisabled]}
            onPress={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.deleteButtonText}>🗑️ Delete Student</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        visible={showDeleteConfirmation}
        title="Move Student to Trash"
        message={`Are you sure you want to move ${student ? formatStudentName(student) : 'this student'} to trash? You can restore it later from the Trash screen.`}
        confirmText="Move to Trash"
        cancelText="Cancel"
        confirmStyle="destructive"
        onConfirm={confirmDelete}
        onCancel={cancelDelete}
      />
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
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  header: {
    backgroundColor: '#fff',
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  studentName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 4,
  },
  studentId: {
    fontSize: 16,
    color: '#6b7280',
  },
  section: {
    backgroundColor: '#fff',
    marginTop: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e5e7eb',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  infoLabel: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 16,
    color: '#1f2937',
    fontWeight: '600',
  },
  actionsSection: {
    paddingHorizontal: 16,
    paddingTop: 24,
    gap: 12,
  },
  editButton: {
    backgroundColor: '#f59e0b',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    backgroundColor: '#dc2626',
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  deleteButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
