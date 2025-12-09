import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Constants from 'expo-constants';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';

type SettingsScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'Settings'
>;

export default function SettingsScreen() {
  const navigation = useNavigation<SettingsScreenNavigationProp>();
  const { isOffline } = useNetworkStatus();

  // Get version from expo config
  const version = Constants.expoConfig?.version || '1.0.0';

  const settingsOptions = [
    {
      id: 'profile',
      title: 'Profile',
      description: 'Edit your profile information',
      icon: '👤',
      onPress: () => navigation.navigate('Profile'),
    },
    {
      id: 'preferences',
      title: 'Preferences',
      description: 'Manage grades and sections',
      icon: '⚙️',
      onPress: () => navigation.navigate('Preferences'),
    },
    {
      id: 'manage-stories',
      title: 'Manage Stories',
      description: 'Add, edit, or delete reading stories',
      icon: '📚',
      onPress: () => navigation.navigate('ManageStories'),
    },
    {
      id: 'analytics',
      title: 'Analytics',
      description: 'View assessment statistics',
      icon: '📊',
      onPress: () => navigation.navigate('SettingsAnalytics'),
    },
    {
      id: 'change-passcode',
      title: 'Change Passcode',
      description: 'Update your settings passcode',
      icon: '🔐',
      onPress: () => navigation.navigate('ChangePasscode'),
    },
  ];

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}
      
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.subtitle}>Manage your account and preferences</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {settingsOptions.map(option => (
          <TouchableOpacity
            key={option.id}
            style={[
              styles.optionCard,
              isOffline && styles.optionCardDisabled,
            ]}
            onPress={option.onPress}
            disabled={isOffline}
          >
            <Text style={styles.optionIcon}>{option.icon}</Text>
            <View style={styles.optionContent}>
              <Text style={[
                styles.optionTitle,
                isOffline && styles.textDisabled,
              ]}>
                {option.title}
              </Text>
              <Text style={[
                styles.optionDescription,
                isOffline && styles.textDisabled,
              ]}>
                {option.description}
              </Text>
            </View>
            <Text style={[
              styles.optionArrow,
              isOffline && styles.textDisabled,
            ]}>
              ›
            </Text>
          </TouchableOpacity>
        ))}

        <View style={styles.versionContainer}>
          <Text style={styles.versionLabel}>Version</Text>
          <Text style={styles.versionText}>{version}</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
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
  content: {
    flex: 1,
    padding: 12,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
  optionIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  optionDescription: {
    fontSize: 13,
    color: '#6b7280',
  },
  optionArrow: {
    fontSize: 24,
    color: '#9ca3af',
  },
  optionCardDisabled: {
    opacity: 0.5,
  },
  textDisabled: {
    color: '#9ca3af',
  },
  versionContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginTop: 8,
  },
  versionLabel: {
    fontSize: 12,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 4,
  },
  versionText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '600',
  },
});
