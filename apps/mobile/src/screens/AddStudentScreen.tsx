import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import StudentForm from '../components/StudentForm';
import { StudentFormData } from '../types/student';
import { createStudent } from '../api/studentApi';
import { useAuth } from '../contexts/AuthContext';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';

type AddStudentScreenNavigationProp = StackNavigationProp<TeacherStackParamList, 'AddStudent'>;

interface AddStudentScreenProps {
  navigation: AddStudentScreenNavigationProp;
}

export default function AddStudentScreen({ navigation }: AddStudentScreenProps) {
  const { isOffline } = useNetworkStatus();
  const { user, session } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (formData: StudentFormData) => {
    setIsLoading(true);

    try {
      // Check if user is authenticated
      if (!user || !session) {
        Alert.alert('Error', 'You must be logged in to add students');
        setIsLoading(false);
        return;
      }

      const teacherId = user.id;

      // Create student
      const { student, error } = await createStudent(formData, teacherId);

      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
        setIsLoading(false);
        return;
      }

      if (student) {
        Alert.alert(
          'Success',
          'Student added successfully',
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

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}
      <StudentForm onSubmit={handleSubmit} isLoading={isLoading} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
});
