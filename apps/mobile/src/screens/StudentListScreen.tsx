import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { Student } from '../types/student';
import { getStudentsByTeacherPaginated, canStudentTakeAssessment, formatStudentName } from '../api/studentApi';
import { softDeleteStudentWithAudit } from '../api/trashService';
import { useAuth } from '../contexts/AuthContext';
import StudentRow from '../components/StudentRow';
import { analyzeError } from '../utils/networkHelpers';
import ErrorDisplay from '../components/ErrorDisplay';
import ConfirmationDialog from '../components/ConfirmationDialog';
import ErrorBoundary from '../components/ErrorBoundary';
import { useDebouncedCallback } from '../hooks/useDebounce';
import { useDataCache, DEFAULT_TTL } from '../hooks/useDataCache';
import { memoryMonitor } from '../utils/memoryMonitor';
import { retryWithBackoff } from '../utils/retryWithBackoff';

type StudentListScreenNavigationProp = StackNavigationProp<TeacherStackParamList, 'StudentList'>;

// FlatList optimization constants
const ITEM_HEIGHT = 80;
const INITIAL_NUM_TO_RENDER = 10;
const MAX_TO_RENDER_PER_BATCH = 10;
const WINDOW_SIZE = 5;

// Pagination constants
const PAGE_SIZE = 20;

export default function StudentListScreen() {
  const navigation = useNavigation<StudentListScreenNavigationProp>();
  const { user, session } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [gradeFilter, setGradeFilter] = useState<string>('');
  const [sectionFilter, setSectionFilter] = useState<string>('');
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  // Data cache for students
  const cache = useDataCache<Student[]>(DEFAULT_TTL.STUDENTS);

  const fetchStudents = async (bypassCache: boolean = false, resetPagination: boolean = true) => {
    try {
      // Check if user is authenticated
      if (!user || !session) {
        setError('No active session');
        setLoading(false);
        return;
      }

      const cacheKey = `students_${user.id}_page_0`;

      // Check cache first (unless bypassing) - only for first page
      if (!bypassCache && resetPagination) {
        const cached = cache.getCached(cacheKey);
        if (cached !== null) {
          setStudents(cached);
          setFilteredStudents(cached);
          setError(null);
          setLoading(false);
          setRefreshing(false);
          setIsRetrying(false);
          setCurrentPage(0);
          return;
        }
      }

      const startTime = Date.now();
      const page = resetPagination ? 0 : currentPage;
      
      // Wrap fetch with retry logic
      const result = await retryWithBackoff(
        () => getStudentsByTeacherPaginated(user.id, { page, pageSize: PAGE_SIZE }),
        {
          maxRetries: 3,
          initialDelay: 1000,
          onRetry: (error, attempt, delay) => {
            console.log(`[StudentListScreen] Retry attempt ${attempt + 1} after ${delay}ms`);
          },
        }
      );

      const { 
        students: fetchedStudents, 
        totalCount: count,
        hasMore: more,
        error: fetchError 
      } = result;

      if (fetchError) {
        const { userMessage } = analyzeError(fetchError);
        setError(userMessage);
      } else {
        if (resetPagination) {
          setStudents(fetchedStudents);
          setFilteredStudents(fetchedStudents);
          setCurrentPage(0);
        } else {
          // Append to existing students for load more
          const updatedStudents = [...students, ...fetchedStudents];
          setStudents(updatedStudents);
          setFilteredStudents(updatedStudents);
        }
        
        setTotalCount(count);
        setHasMore(more);
        setError(null);

        // Cache the first page results
        if (resetPagination) {
          cache.setCached(cacheKey, fetchedStudents);
          memoryMonitor.updateCacheSize(cache.getSize());
        }
      }

      // Log performance
      const duration = Date.now() - startTime;
      memoryMonitor.logPerformanceWarning('Student list fetch', duration, 1000);
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      setError(userMessage);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setIsRetrying(false);
      setLoadingMore(false);
    }
  };

  const loadMoreStudents = async () => {
    if (loadingMore || !hasMore || loading) {
      return;
    }

    setLoadingMore(true);
    setCurrentPage(prev => prev + 1);
    
    try {
      if (!user || !session) {
        return;
      }

      const nextPage = currentPage + 1;
      const { 
        students: fetchedStudents, 
        totalCount: count,
        hasMore: more,
        error: fetchError 
      } = await getStudentsByTeacherPaginated(user.id, { page: nextPage, pageSize: PAGE_SIZE });

      if (fetchError) {
        const { userMessage } = analyzeError(fetchError);
        setError(userMessage);
      } else {
        const updatedStudents = [...students, ...fetchedStudents];
        setStudents(updatedStudents);
        setFilteredStudents(updatedStudents);
        setTotalCount(count);
        setHasMore(more);
        setError(null);
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      setError(userMessage);
    } finally {
      setLoadingMore(false);
    }
  };

  // Debounced fetch for focus events (300ms delay)
  const [debouncedFetchStudents, cancelFetch] = useDebouncedCallback(
    () => fetchStudents(false),
    300
  );

  useEffect(() => {
    fetchStudents(false);
  }, []);

  // Debounced refresh when screen comes into focus
  // This prevents rapid successive queries when navigating
  useFocusEffect(
    useCallback(() => {
      debouncedFetchStudents();

      return () => {
        cancelFetch();
      };
    }, [debouncedFetchStudents, cancelFetch])
  );

  // Filter students when filters change
  useEffect(() => {
    let filtered = students;

    if (gradeFilter) {
      filtered = filtered.filter(s => 
        s.grade_level.toLowerCase().includes(gradeFilter.toLowerCase())
      );
    }

    if (sectionFilter) {
      filtered = filtered.filter(s => 
        s.section?.toLowerCase().includes(sectionFilter.toLowerCase())
      );
    }

    setFilteredStudents(filtered);
  }, [gradeFilter, sectionFilter, students]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // Bypass cache on manual refresh and reset pagination
    fetchStudents(true, true);
  }, []);

  const handleStudentPress = async (student: Student) => {
    // Check if student can take assessment
    const { canTake } = await canStudentTakeAssessment(student.id);
    
    // Build alert options based on student status
    const alertOptions: any[] = [];
    
    if (canTake) {
      alertOptions.push({
        text: 'Start Assessment',
        onPress: () => navigation.navigate('StartAssessment', {
          studentId: student.id,
          studentName: `${student.first_name} ${student.last_name}`,
        }),
      });
    } else {
      alertOptions.push({
        text: 'Assessment Completed',
        style: 'default',
        onPress: () => Alert.alert(
          'Assessment Completed',
          'This student has already completed an assessment. To allow a retake, please delete their existing assessment record from the Records screen.'
        ),
      });
    }
    
    alertOptions.push(
      {
        text: 'View Records',
        onPress: () => navigation.navigate('Records', {
          studentId: student.id,
        }),
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => handleDeleteStudent(student),
      },
      {
        text: 'Cancel',
        style: 'cancel',
      }
    );
    
    // Show options: Start Assessment (or message), View Results, Delete
    Alert.alert(
      `${student.first_name} ${student.last_name}`,
      `ID: ${student.external_id}${!canTake ? ' • Done ✓' : ''}`,
      alertOptions
    );
  };

  const handleDeleteStudent = async (student: Student) => {
    setStudentToDelete(student);
    setShowDeleteConfirmation(true);
  };

  const confirmDeleteStudent = async () => {
    if (!studentToDelete || !user || !session) {
      setShowDeleteConfirmation(false);
      setStudentToDelete(null);
      return;
    }

    try {
      const { error } = await softDeleteStudentWithAudit(studentToDelete.id);
      
      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
      } else {
        Alert.alert(
          'Student Moved to Trash',
          `${formatStudentName(studentToDelete)} has been moved to trash. You can restore it from the Trash screen if needed.`
        );
        fetchStudents(); // Refresh list
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setShowDeleteConfirmation(false);
      setStudentToDelete(null);
    }
  };

  const cancelDeleteStudent = () => {
    setShowDeleteConfirmation(false);
    setStudentToDelete(null);
  };

  const handleViewInfo = (student: Student) => {
    // Navigate to student detail screen
    navigation.navigate('StudentDetail', {
      studentId: student.id,
    });
  };

  const handleViewRecords = (student: Student) => {
    // Navigate to records screen filtered for this student
    navigation.navigate('Records', {
      studentId: student.id,
    });
  };

  const handleAddStudent = () => {
    navigation.navigate('AddStudent');
  };

  const handleRetry = () => {
    setIsRetrying(true);
    setError(null);
    // Bypass cache on retry and reset pagination
    fetchStudents(true, true);
  };

  const renderFooter = () => {
    if (!loadingMore) return null;
    
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color="#059669" />
        <Text style={styles.footerText}>Loading more students...</Text>
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>📚</Text>
      <Text style={styles.emptyTitle}>No Students Yet</Text>
      <Text style={styles.emptyText}>
        Add your first student to start conducting reading assessments
      </Text>
      <TouchableOpacity style={styles.emptyButton} onPress={handleAddStudent}>
        <Text style={styles.emptyButtonText}>Add Student</Text>
      </TouchableOpacity>
    </View>
  );

  // Memoized render function for FlatList optimization
  const renderStudent = useCallback(({ item }: { item: Student }) => (
    <StudentRow 
      student={item} 
      onPress={handleStudentPress}
      onViewInfo={handleViewInfo}
      onViewRecords={handleViewRecords}
    />
  ), [handleStudentPress, handleViewInfo, handleViewRecords]);

  // Memoized key extractor
  const keyExtractor = useCallback((item: Student) => item.id, []);

  // Memoized getItemLayout for better performance
  const getItemLayout = useCallback(
    (_data: any, index: number) => ({
      length: ITEM_HEIGHT,
      offset: ITEM_HEIGHT * index,
      index,
    }),
    []
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading students...</Text>
      </View>
    );
  }

  if (error && students.length === 0) {
    return (
      <View style={styles.container}>
        <ErrorDisplay 
          error={error} 
          onRetry={handleRetry}
          isRetrying={isRetrying}
        />
      </View>
    );
  }

  const studentCountText = filteredStudents.length === 1 ? '1 Student' : `${filteredStudents.length} Students`;

  return (
    <ErrorBoundary>
      <View style={styles.container}>
        {/* <OfflineIndicator isOffline={isOffline} /> */}
        <View style={styles.header}>
        <Text style={styles.headerTitle}>My Students</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity 
            style={styles.trashButton} 
            onPress={() => navigation.navigate('Trash')}
          >
            <Text style={styles.trashButtonText}>🗑️ Trash</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.addButton} onPress={handleAddStudent}>
            <Text style={styles.addButtonText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        <TextInput
          style={styles.filterInput}
          placeholder="Filter by grade..."
          placeholderTextColor="#9ca3af"
          value={gradeFilter}
          onChangeText={setGradeFilter}
        />
        <TextInput
          style={styles.filterInput}
          placeholder="Filter by section..."
          placeholderTextColor="#9ca3af"
          value={sectionFilter}
          onChangeText={setSectionFilter}
        />
      </View>

      {/* Student Count */}
      <View style={styles.countContainer}>
        <Text style={styles.countText}>({studentCountText})</Text>
      </View>

      <FlatList
        data={filteredStudents}
        renderItem={renderStudent}
        keyExtractor={keyExtractor}
        getItemLayout={getItemLayout}
        contentContainerStyle={filteredStudents.length === 0 ? styles.emptyList : styles.list}
        ListEmptyComponent={renderEmptyState}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#059669']}
            tintColor="#059669"
          />
        }
        // Memory optimizations for Expo Go
        removeClippedSubviews={true}
        maxToRenderPerBatch={MAX_TO_RENDER_PER_BATCH}
        updateCellsBatchingPeriod={50}
        initialNumToRender={INITIAL_NUM_TO_RENDER}
        windowSize={WINDOW_SIZE}
      />

        {/* Delete Confirmation Dialog */}
        <ConfirmationDialog
          visible={showDeleteConfirmation}
          title="Move Student to Trash"
          message={`Are you sure you want to move ${studentToDelete ? formatStudentName(studentToDelete) : 'this student'} to trash? You can restore it later from the Trash screen.`}
          confirmText="Move to Trash"
          cancelText="Cancel"
          confirmStyle="destructive"
          onConfirm={confirmDeleteStudent}
          onCancel={cancelDeleteStudent}
        />
      </View>
    </ErrorBoundary>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  trashButton: {
    backgroundColor: '#6b7280',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  trashButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  addButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  list: {
    paddingVertical: 8,
  },
  emptyList: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  emptyButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  filtersContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  filterInput: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#1f2937',
  },
  countContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f9fafb',
  },
  countText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
});
