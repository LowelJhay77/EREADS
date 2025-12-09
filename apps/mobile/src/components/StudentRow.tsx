import React, { memo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Student } from '../types/student';

interface StudentRowProps {
  student: Student;
  onPress: (student: Student) => void;
  onViewInfo?: (student: Student) => void;
  onViewRecords?: (student: Student) => void;
}

const StudentRow = memo(function StudentRow({ student, onPress, onViewInfo, onViewRecords }: StudentRowProps) {
  const handleMainPress = () => {
    onPress(student);
  };

  const handleInfoPress = (e: any) => {
    e.stopPropagation();
    if (onViewInfo) {
      onViewInfo(student);
    }
  };

  const handleRecordsPress = (e: any) => {
    e.stopPropagation();
    if (onViewRecords) {
      onViewRecords(student);
    }
  };

  return (
    <TouchableOpacity 
      style={styles.container}
      onPress={handleMainPress}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <View style={styles.mainInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>{`${student.first_name} ${student.last_name}`}</Text>
            {student.has_completed_assessment && (
              <View style={styles.doneBadge}>
                <Text style={styles.doneBadgeText}>✓ Done</Text>
              </View>
            )}
          </View>
          <Text style={styles.studentId}>ID: {student.external_id}</Text>
        </View>
        <View style={styles.detailsRow}>
          <View style={styles.detail}>
            <Text style={styles.detailLabel}>Grade:</Text>
            <Text style={styles.detailValue}>{student.grade_level}</Text>
          </View>
          {student.section && (
            <View style={styles.detail}>
              <Text style={styles.detailLabel}>Section:</Text>
              <Text style={styles.detailValue}>{student.section}</Text>
            </View>
          )}
          {student.age && (
            <View style={styles.detail}>
              <Text style={styles.detailLabel}>Age:</Text>
              <Text style={styles.detailValue}>{student.age}</Text>
            </View>
          )}
        </View>
        {(onViewInfo || onViewRecords) && (
          <View style={styles.buttonRow}>
            {onViewInfo && (
              <TouchableOpacity 
                style={styles.infoButton}
                onPress={handleInfoPress}
              >
                <Text style={styles.infoButtonText}>👤 Student Info</Text>
              </TouchableOpacity>
            )}
            {onViewRecords && (
              <TouchableOpacity 
                style={styles.recordsButton}
                onPress={handleRecordsPress}
              >
                <Text style={styles.recordsButtonText}>📊 View Records</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
      <View style={styles.chevron}>
        <Text style={styles.chevronText}>›</Text>
      </View>
    </TouchableOpacity>
  );
});

export default StudentRow;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    alignItems: 'center',
  },
  content: {
    flex: 1,
  },
  mainInfo: {
    marginBottom: 8,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  doneBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  doneBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  studentId: {
    fontSize: 14,
    color: '#6b7280',
  },
  detailsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  detail: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 13,
    color: '#6b7280',
    marginRight: 4,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  chevron: {
    marginLeft: 8,
  },
  chevronText: {
    fontSize: 28,
    color: '#9ca3af',
    fontWeight: '300',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  infoButton: {
    flex: 1,
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  infoButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  recordsButton: {
    flex: 1,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  recordsButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
});
