import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { AdminStackParamList } from '../navigation/AdminStack';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import CardGrid, { DashboardCard } from '../components/CardGrid';
import ProfileDropdown from '../components/ProfileDropdown';
import { checkSession } from '../api/authApi';
import { User } from '../types/auth';
import { fetchDashboardStatistics, DashboardStatistics } from '../api/adminApi';
import { supabase } from '../api/supabaseClient';
import { RealtimeChannel } from '@supabase/supabase-js';
import { checkFreeTierUsage } from '../api/azureUsageApi';

type AdminDashboardScreenNavigationProp = StackNavigationProp<
  AdminStackParamList,
  'AdminDashboard'
>;

interface AdminDashboardScreenProps {
  navigation: AdminDashboardScreenNavigationProp;
}

export default function AdminDashboardScreen({
  navigation,
}: AdminDashboardScreenProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null);
  const [statisticsLoading, setStatisticsLoading] = useState(true);
  const [statisticsError, setStatisticsError] = useState<string | null>(null);
  const [isLiveConnected, setIsLiveConnected] = useState(false);
  const [azureUsage, setAzureUsage] = useState<{
    hoursUsed: number;
    hoursRemaining: number;
    percentUsed: number;
    isApproachingLimit: boolean;
  } | null>(null);
  const [azureUsageLoading, setAzureUsageLoading] = useState(true);
  
  // Store channel references for cleanup
  const channelsRef = useRef<RealtimeChannel[]>([]);

  useEffect(() => {
    loadUserData();
  }, []);

  // Refresh statistics when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      loadStatistics();
      loadAzureUsage();
    }, [])
  );

  // Set up real-time subscriptions
  useEffect(() => {
    // Only set up subscriptions after initial statistics are loaded
    if (!statistics) return;

    setupRealtimeSubscriptions();

    // Cleanup function to unsubscribe from all channels
    return () => {
      cleanupRealtimeSubscriptions();
    };
  }, [statistics]);

  const setupRealtimeSubscriptions = () => {
    try {
      // Subscribe to profiles table changes (teachers only)
      const profilesChannel = supabase
        .channel('profiles-changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'profiles',
            filter: 'role=eq.teacher',
          },
          (payload) => {
            console.log('Teacher inserted:', payload);
            setStatistics((prev) =>
              prev ? { ...prev, totalTeachers: prev.totalTeachers + 1 } : prev
            );
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'profiles',
            filter: 'role=eq.teacher',
          },
          (payload) => {
            console.log('Teacher deleted:', payload);
            setStatistics((prev) =>
              prev ? { ...prev, totalTeachers: Math.max(0, prev.totalTeachers - 1) } : prev
            );
          }
        )
        .subscribe((status) => {
          console.log('Profiles channel status:', status);
          if (status === 'SUBSCRIBED') {
            setIsLiveConnected(true);
          } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
            setIsLiveConnected(false);
          }
        });

      // Subscribe to stories table changes
      const storiesChannel = supabase
        .channel('stories-changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'stories',
          },
          (payload) => {
            console.log('Story inserted:', payload);
            setStatistics((prev) =>
              prev ? { ...prev, totalStories: prev.totalStories + 1 } : prev
            );
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'DELETE',
            schema: 'public',
            table: 'stories',
          },
          (payload) => {
            console.log('Story deleted:', payload);
            setStatistics((prev) =>
              prev ? { ...prev, totalStories: Math.max(0, prev.totalStories - 1) } : prev
            );
          }
        )
        .subscribe((status) => {
          console.log('Stories channel status:', status);
        });

      // Subscribe to assessments table changes
      const assessmentsChannel = supabase
        .channel('assessments-changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'assessments',
          },
          (payload) => {
            console.log('Assessment inserted:', payload);
            setStatistics((prev) => {
              if (!prev) return prev;
              
              // Check if the assessment was created today
              const createdAt = new Date((payload.new as any).created_at);
              const today = new Date();
              const isToday =
                createdAt.getDate() === today.getDate() &&
                createdAt.getMonth() === today.getMonth() &&
                createdAt.getFullYear() === today.getFullYear();

              return {
                ...prev,
                totalAssessments: prev.totalAssessments + 1,
                todayAssessments: isToday ? prev.todayAssessments + 1 : prev.todayAssessments,
              };
            });
          }
        )
        .subscribe((status) => {
          console.log('Assessments channel status:', status);
        });

      // Store channel references for cleanup
      channelsRef.current = [profilesChannel, storiesChannel, assessmentsChannel];
    } catch (error) {
      console.error('Failed to set up real-time subscriptions:', error);
      setIsLiveConnected(false);
      // Fallback to manual refresh - statistics will still be refreshed on focus
    }
  };

  const cleanupRealtimeSubscriptions = () => {
    console.log('Cleaning up real-time subscriptions');
    channelsRef.current.forEach((channel) => {
      supabase.removeChannel(channel);
    });
    channelsRef.current = [];
    setIsLiveConnected(false);
  };

  const loadUserData = async () => {
    try {
      const { user: userData, error } = await checkSession();
      if (error || !userData) {
        console.error('Failed to load user data:', error);
        return;
      }
      setUser(userData);
    } catch (error) {
      console.error('Error loading user data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStatistics = async () => {
    setStatisticsLoading(true);
    setStatisticsError(null);
    try {
      const { statistics: stats, error } = await fetchDashboardStatistics();
      if (error) {
        console.error('Failed to load statistics:', error);
        setStatisticsError('Failed to load statistics');
        return;
      }
      setStatistics(stats);
    } catch (error) {
      console.error('Error loading statistics:', error);
      setStatisticsError('Failed to load statistics');
    } finally {
      setStatisticsLoading(false);
    }
  };

  const loadAzureUsage = async () => {
    setAzureUsageLoading(true);
    try {
      const usage = await checkFreeTierUsage();
      setAzureUsage(usage);
    } catch (error) {
      console.error('Error loading Azure usage:', error);
      // Don't show error to user, just log it
    } finally {
      setAzureUsageLoading(false);
    }
  };

  const handleLogout = () => {
    // Reset navigation stack and navigate to login
    // The auth state listener in RootNavigator will also handle this,
    // but we explicitly navigate here for immediate feedback
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'Login' as any }],
      })
    );
  };

  const dashboardCards: DashboardCard[] = [
    {
      id: 'user-management',
      title: 'User Management',
      description: 'Manage teachers and accounts',
      icon: '👥',
      onPress: () => navigation.navigate('UserManagement'),
    },
    {
      id: 'system-logs',
      title: 'System Logs',
      description: 'View system events and activities',
      icon: '📋',
      onPress: () => navigation.navigate('SystemLogs'),
    },
    {
      id: 'content-management',
      title: 'Content Management',
      description: 'Manage stories and materials',
      icon: '📚',
      onPress: () => navigation.navigate('ContentManagement'),
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#2563eb" />
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.name || 'Admin'}</Text>
        </View>
        {user && (
          <ProfileDropdown
            userName={user.name}
            userEmail={user.email}
            userRole={user.role}
            onLogout={handleLogout}
          />
        )}
      </View>
      <View style={styles.content}>
        {/* Statistics Section */}
        <View style={styles.statisticsSection}>
          <View style={styles.sectionTitleContainer}>
            <Text style={styles.sectionTitle}>Dashboard Statistics</Text>
            {isLiveConnected && (
              <View style={styles.liveIndicator}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>Live</Text>
              </View>
            )}
          </View>
          {statisticsLoading ? (
            <View style={styles.statisticsLoadingContainer}>
              <ActivityIndicator size="small" color="#2563eb" />
            </View>
          ) : statisticsError ? (
            <View style={styles.statisticsErrorContainer}>
              <Text style={styles.errorText}>⚠️ {statisticsError}</Text>
            </View>
          ) : statistics ? (
            <View style={styles.statisticsGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{statistics.totalTeachers}</Text>
                <Text style={styles.statLabel}>Total Teachers</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{statistics.totalStories}</Text>
                <Text style={styles.statLabel}>Total Stories</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{statistics.totalAssessments}</Text>
                <Text style={styles.statLabel}>Total Assessments</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{statistics.todayAssessments}</Text>
                <Text style={styles.statLabel}>Today's Assessments</Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Azure Cost Monitoring Section */}
        <View style={styles.statisticsSection}>
          <View style={styles.sectionTitleContainer}>
            <Text style={styles.sectionTitle}>Azure API Usage (This Month)</Text>
          </View>
          {azureUsageLoading ? (
            <View style={styles.statisticsLoadingContainer}>
              <ActivityIndicator size="small" color="#2563eb" />
            </View>
          ) : azureUsage ? (
            <View style={styles.azureUsageContainer}>
              <View style={[
                styles.azureUsageCard,
                azureUsage.isApproachingLimit && styles.azureUsageCardWarning
              ]}>
                <View style={styles.azureUsageHeader}>
                  <Text style={styles.azureUsageTitle}>Free Tier Usage</Text>
                  {azureUsage.isApproachingLimit && (
                    <Text style={styles.warningBadge}>⚠️ High Usage</Text>
                  )}
                </View>
                <View style={styles.azureUsageStats}>
                  <View style={styles.azureUsageStat}>
                    <Text style={[
                      styles.azureUsageValue,
                      azureUsage.isApproachingLimit && styles.azureUsageValueWarning
                    ]}>
                      {azureUsage.hoursUsed.toFixed(2)}h
                    </Text>
                    <Text style={styles.azureUsageLabel}>Used</Text>
                  </View>
                  <View style={styles.azureUsageStat}>
                    <Text style={styles.azureUsageValue}>
                      {azureUsage.hoursRemaining.toFixed(2)}h
                    </Text>
                    <Text style={styles.azureUsageLabel}>Remaining</Text>
                  </View>
                  <View style={styles.azureUsageStat}>
                    <Text style={[
                      styles.azureUsageValue,
                      azureUsage.isApproachingLimit && styles.azureUsageValueWarning
                    ]}>
                      {azureUsage.percentUsed.toFixed(0)}%
                    </Text>
                    <Text style={styles.azureUsageLabel}>of 5h Limit</Text>
                  </View>
                </View>
                <View style={styles.progressBarContainer}>
                  <View style={styles.progressBarBackground}>
                    <View 
                      style={[
                        styles.progressBarFill,
                        { width: `${Math.min(100, azureUsage.percentUsed)}%` },
                        azureUsage.isApproachingLimit && styles.progressBarFillWarning
                      ]} 
                    />
                  </View>
                </View>
                <Text style={styles.azureUsageNote}>
                  💡 Free tier: 5 hours/month • Cost: ~$0.001-0.002 per assessment
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Admin Tools Section */}
        <View style={styles.sectionTitleContainer}>
          <Text style={styles.sectionTitle}>Admin Tools</Text>
        </View>
        <CardGrid cards={dashboardCards} numColumns={2} />
      </View>
    </SafeAreaView>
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
  header: {
    backgroundColor: '#ffffff',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  greeting: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  content: {
    flex: 1,
    paddingTop: 20,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16a34a',
  },
  liveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#16a34a',
  },
  statisticsSection: {
    marginBottom: 24,
  },
  statisticsLoadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  statisticsErrorContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#fef2f2',
    marginHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 14,
    textAlign: 'center',
  },
  statisticsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  azureUsageContainer: {
    paddingHorizontal: 20,
  },
  azureUsageCard: {
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  azureUsageCardWarning: {
    borderWidth: 2,
    borderColor: '#f59e0b',
  },
  azureUsageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  azureUsageTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  warningBadge: {
    fontSize: 12,
    fontWeight: '600',
    color: '#f59e0b',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  azureUsageStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  azureUsageStat: {
    alignItems: 'center',
  },
  azureUsageValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2563eb',
    marginBottom: 4,
  },
  azureUsageValueWarning: {
    color: '#f59e0b',
  },
  azureUsageLabel: {
    fontSize: 11,
    color: '#6b7280',
    textAlign: 'center',
  },
  progressBarContainer: {
    marginBottom: 12,
  },
  progressBarBackground: {
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 4,
  },
  progressBarFillWarning: {
    backgroundColor: '#f59e0b',
  },
  azureUsageNote: {
    fontSize: 11,
    color: '#6b7280',
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
