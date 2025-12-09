import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { checkSession } from '../api/authApi';
import { validatePasscode, updatePasscode } from '../api/settingsApi';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';

export default function ChangePasscodeScreen() {
  const navigation = useNavigation();
  const { isOffline } = useNetworkStatus();
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChangePasscode = async () => {
    // Validation: Check all fields are filled
    if (!currentPasscode || !newPasscode || !confirmPasscode) {
      Alert.alert('Validation Error', 'Please fill in all fields');
      return;
    }

    // Validation: Check passcode length (at least 4 digits)
    if (currentPasscode.length < 4) {
      Alert.alert('Validation Error', 'Current passcode must be at least 4 digits');
      return;
    }

    if (newPasscode.length < 4) {
      Alert.alert('Validation Error', 'New passcode must be at least 4 digits');
      return;
    }

    // Validation: Check new passcodes match
    if (newPasscode !== confirmPasscode) {
      Alert.alert('Validation Error', 'New passcodes do not match');
      setConfirmPasscode('');
      return;
    }

    // Validation: Check new passcode is different from current
    if (currentPasscode === newPasscode) {
      Alert.alert('Validation Error', 'New passcode must be different from current passcode');
      return;
    }

    setLoading(true);
    try {
      // Get current user
      const { user, error: sessionError } = await checkSession();
      if (sessionError || !user) {
        Alert.alert('Error', 'No active session');
        return;
      }

      // Validate current passcode
      const { isValid, hasPasscode, error: validateError } = await validatePasscode(
        user.id,
        currentPasscode
      );

      if (validateError) {
        const { userMessage } = analyzeError(validateError);
        Alert.alert('Error', userMessage);
        return;
      }

      // If no passcode is set, inform user
      if (!hasPasscode) {
        Alert.alert(
          'No Passcode Set',
          'You do not have a passcode set. The new passcode will be created.'
        );
      } else if (!isValid) {
        // Current passcode is incorrect
        Alert.alert('Incorrect Passcode', 'The current passcode you entered is incorrect');
        setCurrentPasscode('');
        return;
      }

      // Update passcode
      const { error: updateError } = await updatePasscode(user.id, newPasscode);

      if (updateError) {
        const { userMessage } = analyzeError(updateError);
        Alert.alert('Error', userMessage);
        return;
      }

      // Success
      Alert.alert(
        'Success',
        'Your passcode has been changed successfully',
        [
          {
            text: 'OK',
            onPress: () => {
              // Clear fields
              setCurrentPasscode('');
              setNewPasscode('');
              setConfirmPasscode('');
              // Navigate back
              navigation.goBack();
            },
          },
        ]
      );
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.icon}>🔐</Text>
          <Text style={styles.title}>Change Passcode</Text>
          <Text style={styles.subtitle}>
            Update your settings access passcode
          </Text>
        </View>

        {/* Current Passcode */}
        <View style={styles.section}>
          <Text style={styles.label}>Current Passcode *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter current passcode"
            value={currentPasscode}
            onChangeText={setCurrentPasscode}
            secureTextEntry
            keyboardType="numeric"
            maxLength={6}
            editable={!loading}
          />
        </View>

        {/* New Passcode */}
        <View style={styles.section}>
          <Text style={styles.label}>New Passcode *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter new passcode (min 4 digits)"
            value={newPasscode}
            onChangeText={setNewPasscode}
            secureTextEntry
            keyboardType="numeric"
            maxLength={6}
            editable={!loading}
          />
          <Text style={styles.helperText}>
            Passcode must be at least 4 digits
          </Text>
        </View>

        {/* Confirm New Passcode */}
        <View style={styles.section}>
          <Text style={styles.label}>Confirm New Passcode *</Text>
          <TextInput
            style={styles.input}
            placeholder="Re-enter new passcode"
            value={confirmPasscode}
            onChangeText={setConfirmPasscode}
            secureTextEntry
            keyboardType="numeric"
            maxLength={6}
            editable={!loading}
          />
        </View>

        {/* Change Button */}
        <TouchableOpacity
          style={[styles.changeButton, (loading || isOffline) && styles.changeButtonDisabled]}
          onPress={handleChangePasscode}
          disabled={loading || isOffline}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.changeButtonText}>Change Passcode</Text>
          )}
        </TouchableOpacity>

        {/* Cancel Button */}
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
          disabled={loading}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>

        {/* Info Box */}
        <View style={styles.infoBox}>
          <Text style={styles.infoIcon}>ℹ️</Text>
          <Text style={styles.infoText}>
            Your passcode protects access to your settings. Make sure to remember it!
          </Text>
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
  content: {
    flex: 1,
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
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
  },
  section: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    textAlign: 'center',
    letterSpacing: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  changeButton: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 12,
  },
  changeButtonDisabled: {
    opacity: 0.6,
  },
  changeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 14,
    color: '#6b7280',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#dbeafe',
    padding: 16,
    borderRadius: 8,
    marginTop: 24,
    alignItems: 'flex-start',
  },
  infoIcon: {
    fontSize: 20,
    marginRight: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: '#1e40af',
    lineHeight: 20,
  },
});
