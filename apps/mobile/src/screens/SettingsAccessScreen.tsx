import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { TeacherStackParamList } from '../navigation/TeacherStack';
import { validatePasscode, hasPasscodeSet } from '../api/settingsApi';
import { checkSession } from '../api/authApi';
import { analyzeError } from '../utils/networkHelpers';

type SettingsAccessScreenNavigationProp = StackNavigationProp<
  TeacherStackParamList,
  'SettingsAccess'
>;

export default function SettingsAccessScreen() {
  const navigation = useNavigation<SettingsAccessScreenNavigationProp>();
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [checkingPasscode, setCheckingPasscode] = useState(true);

  // Check if passcode is set on mount
  useEffect(() => {
    const checkPasscode = async () => {
      try {
        const { user, error: sessionError } = await checkSession();
        if (sessionError || !user) {
          Alert.alert('Error', 'No active session');
          navigation.goBack();
          return;
        }

        const { hasPasscode, error } = await hasPasscodeSet(user.id);
        
        if (error) {
          const { userMessage } = analyzeError(error);
          Alert.alert('Error', userMessage);
          setCheckingPasscode(false);
          return;
        }

        // If no passcode is set, navigate directly to Settings
        if (!hasPasscode) {
          navigation.replace('Settings');
          return;
        }

        setCheckingPasscode(false);
      } catch (err) {
        const errorObj = err as Error;
        const { userMessage } = analyzeError(errorObj);
        Alert.alert('Error', userMessage);
        setCheckingPasscode(false);
      }
    };

    checkPasscode();
  }, [navigation]);

  const handleSubmit = async () => {
    if (!passcode || passcode.length < 4) {
      Alert.alert('Invalid Passcode', 'Please enter a valid passcode (at least 4 digits)');
      return;
    }

    setLoading(true);
    try {
      const { user, error: sessionError } = await checkSession();
      if (sessionError || !user) {
        Alert.alert('Error', 'No active session');
        return;
      }

      const { isValid, hasPasscode, error } = await validatePasscode(user.id, passcode);

      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
        return;
      }

      // If no passcode is set, allow direct access
      if (!hasPasscode) {
        navigation.navigate('Settings');
        return;
      }

      if (isValid) {
        // Navigate to Settings screen
        navigation.navigate('Settings');
        setPasscode(''); // Clear passcode
      } else {
        Alert.alert('Access Denied', 'Incorrect passcode. Please try again.');
        setPasscode('');
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setLoading(false);
    }
  };

  // Show loading while checking if passcode is set
  if (checkingPasscode) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={styles.loadingText}>Checking settings access...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.icon}>🔒</Text>
        <Text style={styles.title}>Settings Access</Text>
        <Text style={styles.subtitle}>Enter your passcode to access settings</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter Passcode"
          value={passcode}
          onChangeText={setPasscode}
          secureTextEntry
          keyboardType="numeric"
          maxLength={6}
          autoFocus
          editable={!loading}
        />

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Unlock Settings</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
          disabled={loading}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#6b7280',
  },
  content: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  icon: {
    fontSize: 64,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  input: {
    width: '100%',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 18,
    textAlign: 'center',
    letterSpacing: 8,
    marginBottom: 16,
  },
  button: {
    width: '100%',
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  cancelButton: {
    paddingVertical: 10,
  },
  cancelButtonText: {
    fontSize: 14,
    color: '#6b7280',
  },
});
