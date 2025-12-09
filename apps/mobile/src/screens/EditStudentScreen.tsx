import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, ActivityIndicator, Text } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import StudentForm from '../components/StudentForm';
import { StudentFormData } from '../types/student';
import { getStudentById, updateStudent } from '../api/studentApi';
import { useAuth } from '../contexts/AuthContext';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';

type EditStudentScreenNavigationProp = StackNavigationProp<TeacherStackParamList, 'EditStudent'>;
type EditStudentScreenRouteProp = RouteProp<TeacherStackParamList, 'EditStudent'>;

interface EditStudentScreenProps {
  navigation: EditStudentScreenNavigationProp;
  route: EditStudentScreenRouteProp;
}

export default function EditStudentScreen({ navigation, route }: EditStudentScreenProps) {
  const { studentId } = route.params;
  const { isOffline } = useNetworkStatus();
  const { user, session } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [initialData, setInitialData] = useState<Partial<StudentFormData> | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchStudentData();
  }, [studentId]);

  const fetchStudentData = async () => {
    try {
      setIsFetching(true);
      setError(null);

      const { student, error: fetchError } = await getStudentById(studentId);

      if (fetchError) {
        const { userMessage } = analyzeError(fetchError);
        setError(userMessage);
        return;
      }

      if (!student) {
        setError('Student not found');
        return;
      }

      // Pre-populate form with existing student data
      setInitialData({
        first_name: student.first_name,
        middle_initial: student.middle_initial || undefined,
        last_name: student.last_name,
        suffix: student.suffix || undefined,
        grade_level: student.grade_level,
        section: student.section,
        age: student.age,
        sex: student.sex,
      });
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      setError(userMessage);
    } finally {
      setIsFetching(false);
    }
  };

  const handleSubmit = async (formData: StudentFormData) => {
    setIsLoading(true);

    try {
      // Check if user is authenticated
      if (!user || !session) {
        Alert.alert('Error', 'You must be logged in to edit students');
        setIsLoading(false);
        return;
      }

      const teacherId = user.id;

      // Update student
      const { student, error } = await updateStudent(studentId, formData, teacherId);

      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
        setIsLoading(false);
        return;
      }

      if (student) {
        Alert.alert(
          'Success',
          'Student updated successfully',
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred');
      setIsLoading(false);
    }
  };

  if (isFetching) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading student data...</Text>
      </View>
    );
  }

  if (error || !initialData) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>{error || 'Failed to load student data'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}
      <StudentForm 
        onSubmit={handleSubmit} 
        isLoading={isLoading}
        initialData={initialData}
        isEditMode={true}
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
  errorText: {
    fontSize: 16,
    color: '#dc2626',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});
