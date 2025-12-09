import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { StackNavigationProp } from '@react-navigation/stack';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { useFocusEffect } from '@react-navigation/native';
import CardGrid, { DashboardCard } from '../components/CardGrid';
import ProfileDropdown from '../components/ProfileDropdown';
import ErrorBoundary from '../components/ErrorBoundary';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../api/supabaseClient';
import { useDebouncedCallback } from '../hooks/useDebounce';
import { useDataCache, DEFAULT_TTL } from '../hooks/useDataCache';
import { memoryMonitor } from '../utils/memoryMonitor';
import { retryWithBackoff } from '../utils/retryWithBackoff';

type TeacherDashboardScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'TeacherDashboard'
>;

interface TeacherDashboardScreenProps {
  navigation: TeacherDashboardScreenNavigationProp;
}

interface DashboardData {
  studentCount: number;
  fullName: string;
  avatarUrl: string | null;
}

export default function TeacherDashboardScreen({
  navigation,
}: TeacherDashboardScreenProps) {
  const { user, isLoading } = useAuth();
  const [studentCount, setStudentCount] = useState<number>(0);
  const [fullName, setFullName] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Data cache for dashboard data
  const cache = useDataCache<DashboardData>(DEFAULT_TTL.DASHBOARD);

  const loadUserData = useCallback(async (bypassCache: boolean = false) => {
    if (!user) {
      setFullName('');
      setAvatarUrl(null);
      return;
    }

    try {
      const cacheKey = `dashboard_${user.id}`;

      // Check cache first (unless bypassing)
      if (!bypassCache) {
        const cached = cache.getCached(cacheKey);
        if (cached !== null) {
          setStudentCount(cached.studentCount);
          setFullName(cached.fullName);
          setAvatarUrl(cached.avatarUrl);
          return;
        }
      }

      const startTime = Date.now();

      // Fetch profile data with retry logic
      const profile = await retryWithBackoff(
        async () => {
          const { data, error } = await supabase
            .from('profiles')
            .select('full_name, avatar_url')
            .eq('id', user.id)
            .single();

          if (error) throw error;
          return data;
        },
        {
          maxRetries: 3,
          initialDelay: 1000,
          onRetry: (error, attempt, delay) => {
            console.log(`[TeacherDashboard] Profile fetch retry ${attempt + 1} after ${delay}ms`);
          },
        }
      ).catch((error) => {
        console.error('Error fetching profile:', error);
        return null;
      });

      // Set full name with fallback to email
      const displayName = profile?.full_name && profile.full_name.trim() !== '' 
        ? profile.full_name 
        : user.email || '';
      setFullName(displayName);
      
      // Set avatar URL
      const avatarUrlValue = profile?.avatar_url || null;
      setAvatarUrl(avatarUrlValue);
      
      // Fetch student count with retry logic
      const count = await fetchStudentCount(user.id);

      // Cache the results
      cache.setCached(cacheKey, {
        studentCount: count,
        fullName: displayName,
        avatarUrl: avatarUrlValue,
      });
      memoryMonitor.updateCacheSize(cache.getSize());

      // Log performance
      const duration = Date.now() - startTime;
      memoryMonitor.logPerformanceWarning('Dashboard data fetch', duration, 1000);
    } catch (error) {
      console.error('Error loading user data:', error);
      setFullName('');
      setAvatarUrl(null);
    }
  }, [user, cache]);

  const fetchStudentCount = async (teacherId: string): Promise<number> => {
    try {
      const result = await retryWithBackoff(
        async () => {
          const { count, error } = await supabase
            .from('students')
            .select('*', { count: 'exact', head: true })
            .eq('teacher_id', teacherId)
            .eq('is_deleted', false);

          if (error) throw error;
          return count;
        },
        {
          maxRetries: 3,
          initialDelay: 1000,
          onRetry: (error, attempt, delay) => {
            console.log(`[TeacherDashboard] Student count retry ${attempt + 1} after ${delay}ms`);
          },
        }
      );

      if (result !== null) {
        setStudentCount(result);
        return result;
      }
      return 0;
    } catch (error) {
      console.error('Error fetching student count:', error);
      return 0;
    }
  };

  // Debounced load for focus events (300ms delay)
  const [debouncedLoadUserData, cancelLoad] = useDebouncedCallback(
    () => loadUserData(false),
    300
  );

  // Use useFocusEffect to refresh data whenever dashboard receives focus
  // Debounced to prevent rapid successive queries
  useFocusEffect(
    useCallback(() => {
      debouncedLoadUserData();

      return () => {
        cancelLoad();
      };
    }, [debouncedLoadUserData, cancelLoad])
  );

  const handleSettings = () => {
    // Navigate to Settings Access screen (passcode protection)
    navigation.navigate('SettingsAccess');
  };

  const dashboardCards: DashboardCard[] = [
    {
      id: 'add-students',
      title: 'Add Students',
      description: 'Register new students',
      icon: '➕',
      onPress: () => navigation.navigate('AddStudent'),
    },
    {
      id: 'student-list',
      title: 'Student List',
      description: `View all students (${studentCount})`,
      icon: '👨‍🎓',
      onPress: () => navigation.navigate('StudentList'),
    },
    {
      id: 'start-assessment',
      title: 'Start Assessment',
      description: 'Begin reading assessment',
      icon: '📖',
      onPress: () => navigation.navigate('StartAssessment'),
    },
    {
      id: 'export-records',
      title: 'Export and Records',
      description: 'View and export data',
      icon: '📊',
      onPress: () => navigation.navigate('Records'),
    },
  ];

  if (isLoading || !user) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
        <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.appTitle}>E-Read</Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity 
            style={styles.settingsButton}
            onPress={handleSettings}
            activeOpacity={0.7}
          >
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
          <ProfileDropdown
            userName={fullName || user.email || ''}
            userEmail={user.email || ''}
            userRole={user.role || ''}
            schoolName={(user as any).school_name}
            avatarUrl={avatarUrl}
            onSettings={handleSettings}
          />
        </View>
      </View>
      <View style={styles.content}>
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>
            Welcome to E-Read Reading Assessment Dashboard
          </Text>
          <Text style={styles.welcomeSubtitle}>
            {fullName || 'Teacher'}
            {user?.school_name && ` • ${user.school_name}`}
          </Text>
        </View>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <CardGrid cards={dashboardCards} numColumns={2} />
      </View>
      </SafeAreaView>
    </ErrorBoundary>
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
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  appTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2563eb',
  },
  settingsButton: {
    padding: 8,
  },
  settingsIcon: {
    fontSize: 24,
  },
  content: {
    flex: 1,
    paddingTop: 24,
  },
  welcomeSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  welcomeTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
    lineHeight: 28,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: '#6b7280',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
});
