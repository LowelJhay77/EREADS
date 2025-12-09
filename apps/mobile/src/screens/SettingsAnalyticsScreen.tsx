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
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { getAssessmentsByTeacher } from '../api/assessmentApi';
import { supabase } from '../api/supabaseClient';
import AnalyticsChart from '../components/AnalyticsChart';

type SettingsAnalyticsScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'SettingsAnalytics'
>;

interface Props {
  navigation: SettingsAnalyticsScreenNavigationProp;
}

// Passing threshold for accuracy
const PASSING_THRESHOLD = 80;

const SettingsAnalyticsScreen: React.FC<Props> = ({ navigation }) => {
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAssessments();
  }, []);

  const fetchAssessments = async () => {
    try {
      setError(null);
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError('User not authenticated');
        setLoading(false);
        return;
      }

      const { assessments: data, error: fetchError } = await getAssessmentsByTeacher(user.id);

      if (fetchError) {
        setError(fetchError.message);
      } else {
        setAssessments(data);
      }
    } catch (err) {
      setError('Failed to load assessments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAssessments();
  };

  // Calculate statistics
  const totalAssessments = assessments.length;
  const averageAccuracy =
    totalAssessments > 0
      ? assessments.reduce((sum, a) => sum + a.accuracy, 0) / totalAssessments
      : 0;
  const averageWPM =
    totalAssessments > 0
      ? assessments.reduce((sum, a) => sum + a.wpm, 0) / totalAssessments
      : 0;
  const passCount = assessments.filter((a) => a.accuracy >= PASSING_THRESHOLD).length;
  const failCount = assessments.filter((a) => a.accuracy < PASSING_THRESHOLD).length;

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
        <TouchableOpacity style={styles.retryButton} onPress={fetchAssessments}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (totalAssessments === 0) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.emptyText}>No assessments yet</Text>
        <Text style={styles.emptySubtext}>
          Complete assessments to see analytics and performance trends
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Summary statistics */}
      <View style={styles.summaryContainer}>
        <Text style={styles.summaryTitle}>Overall Performance</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Total Assessments</Text>
            <Text style={styles.summaryValue}>{totalAssessments}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Avg Accuracy</Text>
            <Text style={styles.summaryValue}>{averageAccuracy.toFixed(1)}%</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Avg WPM</Text>
            <Text style={styles.summaryValue}>{Math.round(averageWPM)}</Text>
          </View>
        </View>
      </View>

      {/* Pass/Fail statistics */}
      <View style={styles.passFailContainer}>
        <Text style={styles.passFailTitle}>Pass/Fail Statistics</Text>
        <Text style={styles.passFailSubtitle}>
          Passing threshold: {PASSING_THRESHOLD}% accuracy
        </Text>
        <View style={styles.passFailGrid}>
          <View style={[styles.passFailCard, styles.passCard]}>
            <Text style={styles.passFailLabel}>Pass</Text>
            <Text style={styles.passFailValue}>{passCount}</Text>
            <Text style={styles.passFailPercentage}>
              {totalAssessments > 0 ? ((passCount / totalAssessments) * 100).toFixed(1) : 0}%
            </Text>
          </View>
          <View style={[styles.passFailCard, styles.failCard]}>
            <Text style={styles.passFailLabel}>Fail</Text>
            <Text style={styles.passFailValue}>{failCount}</Text>
            <Text style={styles.passFailPercentage}>
              {totalAssessments > 0 ? ((failCount / totalAssessments) * 100).toFixed(1) : 0}%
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
        {assessments.slice(0, 10).map((assessment) => (
          <View key={assessment.id} style={styles.recentCard}>
            <View style={styles.recentHeader}>
              <Text style={styles.recentStudent}>
                {assessment.students?.name || 'Unknown Student'}
              </Text>
              <Text style={styles.recentDate}>
                {new Date(assessment.created_at).toLocaleDateString()}
              </Text>
            </View>
            <Text style={styles.recentStory}>
              {assessment.stories?.title || 'Unknown Story'}
            </Text>
            <View style={styles.recentMetrics}>
              <Text style={styles.recentMetric}>Accuracy: {assessment.accuracy.toFixed(1)}%</Text>
              <Text style={styles.recentMetric}>WPM: {assessment.wpm}</Text>
              <Text
                style={[
                  styles.recentStatus,
                  assessment.accuracy >= PASSING_THRESHOLD
                    ? styles.recentStatusPass
                    : styles.recentStatusFail,
                ]}
              >
                {assessment.accuracy >= PASSING_THRESHOLD ? 'PASS' : 'FAIL'}
              </Text>
            </View>
          </View>
        ))}
      </View>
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
  scrollContent: {
    padding: 16,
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
  passFailContainer: {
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
  passFailTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  passFailSubtitle: {
    fontSize: 12,
    color: '#666',
    marginBottom: 12,
  },
  passFailGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  passFailCard: {
    flex: 1,
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  passCard: {
    backgroundColor: '#E8F5E9',
  },
  failCard: {
    backgroundColor: '#FFEBEE',
  },
  passFailLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  passFailValue: {
    fontSize: 32,
    fontWeight: '700',
    color: '#333',
    marginBottom: 4,
  },
  passFailPercentage: {
    fontSize: 14,
    color: '#666',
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
    marginBottom: 4,
  },
  recentStudent: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  recentDate: {
    fontSize: 12,
    color: '#666',
  },
  recentStory: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  recentMetrics: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  recentMetric: {
    fontSize: 12,
    color: '#666',
  },
  recentStatus: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  recentStatusPass: {
    backgroundColor: '#4CAF50',
    color: '#fff',
  },
  recentStatusFail: {
    backgroundColor: '#F44336',
    color: '#fff',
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
});

export default SettingsAnalyticsScreen;
