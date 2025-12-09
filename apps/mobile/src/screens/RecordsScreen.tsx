import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  Modal,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import {
  getAssessmentsByTeacher,
  getDeletedAssessments,
  softDeleteAssessment,
  restoreAssessment,
  permanentlyDeleteAssessment,
  deleteAssessmentWithStatusCheck,
} from '../api/assessmentApi';
import { checkSession } from '../api/authApi';
import { analyzeError } from '../utils/networkHelpers';
import { exportToCSV, exportToCSVWithProgress, ProgressCallback } from '../utils/csvExport';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';
import ErrorDisplay from '../components/ErrorDisplay';

type RecordsScreenNavigationProp = StackNavigationProp<TeacherStackParamList, 'Records'>;
type RecordsScreenRouteProp = RouteProp<TeacherStackParamList, 'Records'>;

type SortOption = 'date-new' | 'date-old' | 'accuracy-high' | 'accuracy-low' | 'speed-fast' | 'speed-slow';

interface AssessmentRecord {
  id: string;
  student_id: string;
  story_id: string;
  language: string;
  accuracy: number;
  wpm: number;
  word_analysis: any;
  is_deleted: boolean;
  created_at: string;
  students: {
    first_name: string;
    last_name: string;
    grade_level: string;
    section?: string;
    age?: number;
  };
  stories: {
    title: string;
  };
}

/**
 * RecordsScreen - Display and manage assessment records only
 * This screen is separate from student profile management.
 * It only handles assessment-related actions (view, export, delete assessments).
 * Student edit/delete actions are handled in StudentDetailScreen.
 */
export default function RecordsScreen() {
  const navigation = useNavigation<RecordsScreenNavigationProp>();
  const route = useRoute<RecordsScreenRouteProp>();
  const { isOffline } = useNetworkStatus();
  const { studentId } = route.params || {};

  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [studentName, setStudentName] = useState<string>('');

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOption, setSortOption] = useState<SortOption>('date-new');

  // Modals
  const [showSortModal, setShowSortModal] = useState(false);

  // Export progress state
  const [exportProgress, setExportProgress] = useState<{
    isExporting: boolean;
    progress: number;
    total: number;
    message: string;
  }>({
    isExporting: false,
    progress: 0,
    total: 0,
    message: '',
  });

  useEffect(() => {
    fetchAssessments();
  }, [showTrash]);

  // Memoized filtered and sorted assessments
  const filteredAssessments = useMemo(() => {
    let filtered = [...assessments];

    // Apply student filter if studentId is provided
    if (studentId) {
      filtered = filtered.filter(a => a.student_id === studentId);
      // Set student name from first record
      if (filtered.length > 0 && !studentName) {
        const student = filtered[0].students;
        setStudentName(`${student.first_name} ${student.last_name}`);
      }
    }

    // Apply search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        a =>
          `${a.students.first_name} ${a.students.last_name}`.toLowerCase().includes(query) ||
          a.stories.title.toLowerCase().includes(query)
      );
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortOption) {
        case 'date-new':
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case 'date-old':
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case 'accuracy-high':
          return b.accuracy - a.accuracy;
        case 'accuracy-low':
          return a.accuracy - b.accuracy;
        case 'speed-fast':
          return b.wpm - a.wpm;
        case 'speed-slow':
          return a.wpm - b.wpm;
        default:
          return 0;
      }
    });

    return filtered;
  }, [assessments, searchQuery, sortOption, studentId, studentName]);

  const fetchAssessments = async () => {
    try {
      setLoading(true);
      const { user, error: sessionError } = await checkSession();
      if (sessionError || !user) {
        setError('No active session');
        return;
      }

      const { assessments: fetchedAssessments, error: assessmentsError } = showTrash
        ? await getDeletedAssessments(user.id)
        : await getAssessmentsByTeacher(user.id);

      if (assessmentsError) {
        const { userMessage } = analyzeError(assessmentsError);
        setError(userMessage);
      } else {
        setAssessments(fetchedAssessments);
        setError(null);
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      setError(userMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (record: AssessmentRecord) => {
    // Navigate to AssessmentResultsScreen for detailed view with word analysis and manual editing capabilities
    // This ensures identical formatting and interaction patterns as per Requirements 7.1, 7.2, 7.4
    navigation.navigate('AssessmentResults', {
      assessmentId: record.id,
    });
  };

  const handleEditRecord = (record: AssessmentRecord) => {
    // Navigate to AssessmentResultsScreen where manual editing capabilities are available
    // This ensures consistent interaction patterns as per Requirements 7.2, 7.4
    navigation.navigate('AssessmentResults', {
      assessmentId: record.id,
    });
  };

  const handleDeleteRecord = async (recordId: string, studentId: string) => {
    Alert.alert(
      'Delete Assessment',
      'Are you sure you want to delete this assessment record? This will move it to trash.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { error } = await deleteAssessmentWithStatusCheck(recordId, studentId);
            if (error) {
              const { userMessage } = analyzeError(error);
              Alert.alert('Error', userMessage);
            } else {
              fetchAssessments();
            }
          },
        },
      ]
    );
  };

  const handleRestore = async (recordId: string) => {
    try {
      const { error } = await restoreAssessment(recordId);
      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert(
          'Restore Failed', 
          userMessage,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Retry', onPress: () => handleRestore(recordId) },
          ]
        );
      } else {
        Alert.alert('Success', 'Assessment record has been restored successfully.');
        fetchAssessments();
      }
    } catch (error) {
      Alert.alert(
        'Restore Failed',
        'An unexpected error occurred while restoring the record.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: () => handleRestore(recordId) },
        ]
      );
    }
  };

  const handlePermanentDelete = async (recordId: string) => {
    Alert.alert(
      'Permanent Delete',
      'This will permanently delete this record. This action cannot be undone!\n\nAre you absolutely sure you want to proceed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await permanentlyDeleteAssessment(recordId);
              if (error) {
                const { userMessage } = analyzeError(error);
                Alert.alert(
                  'Delete Failed', 
                  userMessage,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Retry', onPress: () => handlePermanentDelete(recordId) },
                  ]
                );
              } else {
                Alert.alert('Success', 'Assessment record has been permanently deleted.');
                fetchAssessments();
              }
            } catch (error) {
              Alert.alert(
                'Delete Failed',
                'An unexpected error occurred while deleting the record.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Retry', onPress: () => handlePermanentDelete(recordId) },
                ]
              );
            }
          },
        },
      ]
    );
  };

  const handleExportToCSV = async () => {
    // Check if there are records to export
    if (filteredAssessments.length === 0) {
      Alert.alert('No Records', 'There are no records to export.');
      return;
    }

    // Ensure we only export active records (not deleted ones)
    const activeRecords = filteredAssessments.filter(record => !record.is_deleted);
    
    if (activeRecords.length === 0) {
      Alert.alert('No Active Records', 'There are no active records to export. Deleted records are not included in exports.');
      return;
    }

    // Validate record count before export
    if (activeRecords.length !== filteredAssessments.length) {
      const deletedCount = filteredAssessments.length - activeRecords.length;
      Alert.alert(
        'Export Notice',
        `${deletedCount} deleted record(s) will be excluded from the export. Only ${activeRecords.length} active record(s) will be exported.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue Export', onPress: () => proceedWithExport(activeRecords) },
        ]
      );
      return;
    }

    proceedWithExport(activeRecords);
  };

  const proceedWithExport = async (recordsToExport: AssessmentRecord[]) => {
    try {
      // Set up progress tracking
      setExportProgress({
        isExporting: true,
        progress: 0,
        total: recordsToExport.length,
        message: 'Preparing export...',
      });

      const onProgress: ProgressCallback = (processed: number, total: number) => {
        setExportProgress(prev => ({
          ...prev,
          progress: processed,
          total: total,
          message: `Processing ${processed} of ${total} records...`,
        }));
      };

      // Use enhanced export with progress tracking for large datasets
      const useProgressExport = recordsToExport.length > 50;
      
      // Show initial progress for large exports
      if (useProgressExport) {
        setExportProgress(prev => ({
          ...prev,
          message: `Preparing to export ${recordsToExport.length} records...`,
        }));
      }
      
      let result;
      if (useProgressExport) {
        result = await exportToCSVWithProgress(recordsToExport, {
          onProgress,
          chunkSize: 50,
        });
      } else {
        result = await exportToCSV(recordsToExport);
      }

      // Reset progress state
      setExportProgress({
        isExporting: false,
        progress: 0,
        total: 0,
        message: '',
      });

      if (result.success) {
        // Show success message with file size information and processing time
        let successMessage = result.message;
        
        if (result.fileSize) {
          const fileSizeKB = Math.round(result.fileSize / 1024);
          const fileSizeMB = fileSizeKB > 1024 ? (fileSizeKB / 1024).toFixed(1) : null;
          
          successMessage += fileSizeMB 
            ? `\n\nFile size: ${fileSizeMB} MB`
            : `\n\nFile size: ${fileSizeKB} KB`;
        }
        
        if (result.processingTime) {
          const processingSeconds = (result.processingTime / 1000).toFixed(1);
          successMessage += `\nProcessing time: ${processingSeconds}s`;
        }
        
        if (result.recordsProcessed) {
          successMessage += `\nRecords processed: ${result.recordsProcessed}`;
        }
        
        Alert.alert('Export Successful', successMessage);
      } else {
        // Show error message with retry option and specific error details
        Alert.alert(
          'Export Failed',
          result.message,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Retry', onPress: handleExportToCSV },
          ]
        );
      }
    } catch (error) {
      // Reset progress state on error
      setExportProgress({
        isExporting: false,
        progress: 0,
        total: 0,
        message: '',
      });

      // Handle unexpected errors with specific guidance
      const errorMessage = error instanceof Error 
        ? `An unexpected error occurred: ${error.message}`
        : 'An unexpected error occurred while exporting.';

      Alert.alert(
        'Export Failed',
        errorMessage,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Retry', onPress: handleExportToCSV },
        ]
      );
    }
  };

  const getSortLabel = (option: SortOption): string => {
    switch (option) {
      case 'date-new':
        return 'Newest';
      case 'date-old':
        return 'Oldest';
      case 'accuracy-high':
        return 'Accuracy ↓';
      case 'accuracy-low':
        return 'Accuracy ↑';
      case 'speed-fast':
        return 'WPM ↓';
      case 'speed-slow':
        return 'WPM ↑';
      default:
        return 'Date';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Loading records...</Text>
      </View>
    );
  }

  if (error) {
    return <ErrorDisplay error={error} onRetry={fetchAssessments} showRetry={!isOffline} />;
  }

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>
          {showTrash ? 'Trash' : studentName ? `${studentName}'s Records` : 'Assessment Records'}
        </Text>
        <Text style={styles.subtitle}>
          {filteredAssessments.length} {filteredAssessments.length === 1 ? 'record' : 'records'}
        </Text>
      </View>

      {/* Toggle Trash */}
      <View style={styles.toggleContainer}>
        <TouchableOpacity
          style={[styles.toggleButton, !showTrash && styles.toggleButtonActive]}
          onPress={() => setShowTrash(false)}
        >
          <Text style={[styles.toggleText, !showTrash && styles.toggleTextActive]}>
            📋 Active Records
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleButton, showTrash && styles.toggleButtonActive]}
          onPress={() => setShowTrash(true)}
        >
          <Text style={[styles.toggleText, showTrash && styles.toggleTextActive]}>
            🗑️ Deleted Records
          </Text>
        </TouchableOpacity>
      </View>

      {/* Filters and Actions */}
      {!showTrash && (
        <View style={styles.filtersContainer}>
          {/* Search */}
          <TextInput
            style={styles.searchInput}
            placeholder="Search by student or story..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />

          {/* Filter Row */}
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterButton, styles.sortButton]}
              onPress={() => setShowSortModal(true)}
            >
              <Text style={styles.filterButtonText}>
                ⬆️ Sort: {getSortLabel(sortOption)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.filterButton,
                exportProgress.isExporting && styles.filterButtonDisabled
              ]}
              onPress={handleExportToCSV}
              disabled={exportProgress.isExporting}
            >
              {exportProgress.isExporting ? (
                <View style={styles.exportProgressContainer}>
                  <ActivityIndicator size="small" color="#1f2937" />
                  <Text style={styles.filterButtonText}>Exporting...</Text>
                </View>
              ) : (
                <Text style={styles.filterButtonText}>📊 Export CSV</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Records List */}
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {filteredAssessments.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>{showTrash ? '🗑️' : '📋'}</Text>
            <Text style={styles.emptyText}>
              {showTrash ? 'Trash is empty' : 'No assessment records yet'}
            </Text>
          </View>
        ) : (
          filteredAssessments.map(record => (
            <View
              key={record.id}
              style={styles.recordCard}
            >
              <View style={styles.recordHeader}>
                <View style={styles.studentNameContainer}>
                  <Text style={styles.studentName}>
                    {record.students.first_name} {record.students.last_name}
                  </Text>
                  {record.word_analysis?.manually_edited && (
                    <Text style={styles.editedIndicator}>✏️ Edited</Text>
                  )}
                </View>
                <Text style={styles.recordDate}>
                  {new Date(record.created_at).toLocaleDateString()}
                </Text>
              </View>

              <Text style={styles.storyTitle}>{record.stories.title}</Text>

              <View style={styles.recordStats}>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Accuracy</Text>
                  <Text style={[styles.statValue, { color: record.accuracy >= 95 ? '#059669' : record.accuracy >= 85 ? '#d97706' : '#dc2626' }]}>
                    {record.accuracy.toFixed(1)}%
                  </Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>WPM</Text>
                  <Text style={styles.statValue}>{Math.round(record.wpm)}</Text>
                </View>
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Grade</Text>
                  <Text style={styles.statValue}>{record.students.grade_level}</Text>
                </View>
                {record.students.section && (
                  <View style={styles.stat}>
                    <Text style={styles.statLabel}>Section</Text>
                    <Text style={styles.statValue}>{record.students.section}</Text>
                  </View>
                )}
              </View>

              {/* Word Analysis Summary - consistent with AssessmentResultsScreen */}
              {record.word_analysis && (
                <View style={styles.wordAnalysisSummary}>
                  <Text style={styles.wordAnalysisLabel}>Word Analysis:</Text>
                  <View style={styles.wordAnalysisStats}>
                    <Text style={styles.wordAnalysisStat}>
                      ✅ {record.word_analysis.correct_words || 0}
                    </Text>
                    <Text style={styles.wordAnalysisStat}>
                      ❌ {record.word_analysis.incorrect_words || 0}
                    </Text>
                    <Text style={styles.wordAnalysisStat}>
                      ⏭️ {record.word_analysis.skipped_words || 0}
                    </Text>
                    <Text style={styles.wordAnalysisStat}>
                      📊 {record.word_analysis.total_words || 0} total
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.recordActions}>
                {showTrash ? (
                  <>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleRestore(record.id)}
                    >
                      <Text style={styles.actionButtonText}>↩️ Restore</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.deleteButton]}
                      onPress={() => handlePermanentDelete(record.id)}
                    >
                      <Text style={[styles.actionButtonText, styles.deleteButtonText]}>
                        🗑️ Delete Assessment
                      </Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.viewButton]}
                      onPress={() => handleViewDetails(record)}
                    >
                      <Text style={[styles.actionButtonText, styles.viewButtonText]}>👁️ View Details</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.editButton]}
                      onPress={() => handleEditRecord(record)}
                    >
                      <Text style={[styles.actionButtonText, styles.editButtonText]}>✏️ Edit Results</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.deleteRecordButton]}
                      onPress={() => handleDeleteRecord(record.id, record.student_id)}
                    >
                      <Text style={[styles.actionButtonText, styles.deleteRecordButtonText]}>🗑️ Delete</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Export Progress Modal */}
      <Modal visible={exportProgress.isExporting && exportProgress.total > 50} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.progressModalContent}>
            <Text style={styles.progressModalTitle}>Exporting Records</Text>
            <Text style={styles.progressModalMessage}>{exportProgress.message}</Text>
            
            <View style={styles.progressBarContainer}>
              <View 
                style={[
                  styles.progressBar,
                  { 
                    width: exportProgress.total > 0 
                      ? `${(exportProgress.progress / exportProgress.total) * 100}%` 
                      : '0%' 
                  }
                ]}
              />
            </View>
            
            <Text style={styles.progressText}>
              {exportProgress.progress} of {exportProgress.total} records
            </Text>
          </View>
        </View>
      </Modal>

      {/* Sort Modal */}
      <Modal visible={showSortModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Sort By</Text>

            {[
              { value: 'date-new', label: 'Date (Newest First)' },
              { value: 'date-old', label: 'Date (Oldest First)' },
              { value: 'accuracy-high', label: 'Accuracy (High to Low)' },
              { value: 'accuracy-low', label: 'Accuracy (Low to High)' },
              { value: 'speed-fast', label: 'Speed (Fast to Slow)' },
              { value: 'speed-slow', label: 'Speed (Slow to Fast)' },
            ].map(option => (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.modalOption,
                  sortOption === option.value && styles.modalOptionSelected,
                ]}
                onPress={() => {
                  setSortOption(option.value as SortOption);
                  setShowSortModal(false);
                }}
              >
                <Text
                  style={[
                    styles.modalOptionText,
                    sortOption === option.value && styles.modalOptionTextSelected,
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={styles.modalCloseButton}
              onPress={() => setShowSortModal(false)}
            >
              <Text style={styles.modalCloseButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 12,
    gap: 8,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  toggleButtonActive: {
    backgroundColor: '#059669',
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  toggleTextActive: {
    color: '#fff',
  },
  filtersContainer: {
    backgroundColor: '#fff',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  searchInput: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 14,
    marginBottom: 8,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  sortButton: {
    backgroundColor: '#dbeafe',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  filterButtonDisabled: {
    opacity: 0.6,
  },
  exportProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressModalContent: {
    backgroundColor: '#fff',
    margin: 40,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  progressModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  progressModalMessage: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
    textAlign: 'center',
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    marginBottom: 12,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#059669',
    borderRadius: 4,
  },
  progressText: {
    fontSize: 12,
    color: '#6b7280',
  },
  wordAnalysisSummary: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  wordAnalysisLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 4,
  },
  wordAnalysisStats: {
    flexDirection: 'row',
    gap: 12,
    flexWrap: 'wrap',
  },
  wordAnalysisStat: {
    fontSize: 12,
    color: '#6b7280',
  },
  studentNameContainer: {
    flex: 1,
  },
  editedIndicator: {
    fontSize: 10,
    color: '#d97706',
    fontWeight: '500',
    marginTop: 2,
  },
  content: {
    flex: 1,
    padding: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
  },
  recordCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  studentName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  recordDate: {
    fontSize: 12,
    color: '#6b7280',
  },
  storyTitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 12,
  },
  recordStats: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  stat: {
    flex: 1,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  recordActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  viewButton: {
    backgroundColor: '#dbeafe',
  },
  viewButtonText: {
    color: '#2563eb',
  },
  editButton: {
    backgroundColor: '#fef3c7',
  },
  editButtonText: {
    color: '#d97706',
  },
  deleteRecordButton: {
    backgroundColor: '#fee2e2',
  },
  deleteRecordButtonText: {
    color: '#dc2626',
  },
  deleteButton: {
    backgroundColor: '#dc2626',
  },
  deleteButtonText: {
    color: '#fff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  modalOption: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#f3f4f6',
  },
  modalOptionSelected: {
    backgroundColor: '#dbeafe',
  },
  modalOptionText: {
    fontSize: 16,
    color: '#1f2937',
  },
  modalOptionTextSelected: {
    color: '#2563eb',
    fontWeight: '600',
  },
  modalCloseButton: {
    marginTop: 8,
    paddingVertical: 14,
    alignItems: 'center',
  },
  modalCloseButtonText: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
});
