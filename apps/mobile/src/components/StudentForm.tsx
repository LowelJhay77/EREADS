import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { validateStudentForm, StudentFormErrors } from '../utils/validation';
import { StudentFormData } from '../types/student';
import { GradeSection } from '../api/settingsApi';
import { 
  preferenceValidator, 
  PreferenceValidationState,
  PreferenceErrorType 
} from '../utils/PreferenceValidator';
import { TeacherStackParamList } from '../types/navigation';

interface StudentFormProps {
  onSubmit: (data: StudentFormData) => void;
  onNavigateToSettings?: () => void;
  isLoading?: boolean;
  initialData?: Partial<StudentFormData>;
  isEditMode?: boolean;
}

type StudentFormNavigationProp = StackNavigationProp<TeacherStackParamList>;

export default function StudentForm({ 
  onSubmit, 
  onNavigateToSettings, 
  isLoading = false, 
  initialData, 
  isEditMode = false 
}: StudentFormProps) {
  const navigation = useNavigation<StudentFormNavigationProp>();
  const [firstName, setFirstName] = useState(initialData?.first_name || '');
  const [middleInitial, setMiddleInitial] = useState(initialData?.middle_initial || '');
  const [lastName, setLastName] = useState(initialData?.last_name || '');
  const [suffix, setSuffix] = useState<string>(initialData?.suffix ?? 'None');
  const [gradeLevel, setGradeLevel] = useState(initialData?.grade_level || '');
  const [section, setSection] = useState(initialData?.section || '');
  const [age, setAge] = useState(initialData?.age?.toString() || '');
  const [sex, setSex] = useState(initialData?.sex || '');
  const [errors, setErrors] = useState<StudentFormErrors>({});
  
  // Enhanced preferences state using PreferenceValidator
  const [preferencesState, setPreferencesState] = useState<PreferenceValidationState>({
    state: 'loading',
    preferences: [],
    canRetry: false,
  });
  const [retryCount, setRetryCount] = useState(0);

  // Load teacher preferences on component mount
  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      setPreferencesState(prev => ({ ...prev, state: 'loading' }));
      
      const validationState = await preferenceValidator.loadCurrentUserPreferences();
      setPreferencesState(validationState);
      
      console.log('[StudentForm] Preferences loaded:', validationState);
    } catch (error) {
      console.error('[StudentForm] Error loading preferences:', error);
      setPreferencesState({
        state: 'error',
        preferences: [],
        errorMessage: 'An unexpected error occurred while loading preferences.',
        errorType: 'server',
        canRetry: true,
      });
    }
  };

  const handleRetryPreferences = async () => {
    setRetryCount(prev => prev + 1);
    await loadPreferences();
  };

  const handleNavigateToSettings = () => {
    if (onNavigateToSettings) {
      onNavigateToSettings();
    } else {
      // Default navigation to Settings via SettingsAccess (passcode protection)
      navigation.navigate('SettingsAccess');
    }
  };

  // Get available sections for selected grade
  const availableSections = preferencesState.preferences.find(p => p.grade === gradeLevel)?.sections || [];

  // Handle grade level change - reset section when grade changes
  const handleGradeLevelChange = (value: string) => {
    setGradeLevel(value);
    setSection(''); // Reset section when grade changes
    if (errors.grade_level) {
      setErrors({ ...errors, grade_level: undefined });
    }
  };

  // Handle middle initial input (single character only, uppercase)
  const handleMiddleInitialChange = (text: string) => {
    const cleaned = text.replace(/[^A-Za-z]/g, '').toUpperCase();
    setMiddleInitial(cleaned.slice(0, 1));
    if (errors.middle_initial) {
      setErrors({ ...errors, middle_initial: undefined });
    }
  };

  const handleSubmit = () => {
    // Validate form
    const validationErrors = validateStudentForm(
      firstName,
      lastName,
      gradeLevel,
      section,
      age ? parseInt(age, 10) : undefined,
      sex,
      middleInitial,
      suffix
    );

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    // Clear errors and submit
    setErrors({});
    const formData: StudentFormData = {
      first_name: firstName.trim(),
      middle_initial: middleInitial.trim() || undefined,
      last_name: lastName.trim(),
      suffix: suffix === 'None' ? null : (suffix as 'Jr.' | 'Sr.' | 'III'),
      grade_level: gradeLevel.trim(),
      section: section.trim(),
      age: parseInt(age, 10),
      sex: sex as 'Male' | 'Female',
    };

    onSubmit(formData);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* First Name Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            First Name <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={[styles.input, errors.first_name ? styles.inputError : null]}
            value={firstName}
            onChangeText={(text) => {
              setFirstName(text);
              if (errors.first_name) {
                setErrors({ ...errors, first_name: undefined });
              }
            }}
            placeholder="Enter first name"
            placeholderTextColor="#9ca3af"
            editable={!isLoading}
            autoCapitalize="words"
          />
          {errors.first_name && <Text style={styles.errorText}>{errors.first_name}</Text>}
        </View>

        {/* Middle Initial Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Middle Initial
          </Text>
          <TextInput
            style={[styles.input, errors.middle_initial ? styles.inputError : null]}
            value={middleInitial}
            onChangeText={handleMiddleInitialChange}
            placeholder="MI (optional)"
            placeholderTextColor="#9ca3af"
            editable={!isLoading}
            maxLength={1}
            autoCapitalize="characters"
          />
          {errors.middle_initial && <Text style={styles.errorText}>{errors.middle_initial}</Text>}
        </View>

        {/* Last Name Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Last Name <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={[styles.input, errors.last_name ? styles.inputError : null]}
            value={lastName}
            onChangeText={(text) => {
              setLastName(text);
              if (errors.last_name) {
                setErrors({ ...errors, last_name: undefined });
              }
            }}
            placeholder="Enter last name"
            placeholderTextColor="#9ca3af"
            editable={!isLoading}
            autoCapitalize="words"
          />
          {errors.last_name && <Text style={styles.errorText}>{errors.last_name}</Text>}
        </View>

        {/* Suffix Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Suffix
          </Text>
          <View style={[styles.pickerContainer, errors.suffix ? styles.pickerError : null]}>
            <Picker
              selectedValue={suffix}
              onValueChange={(value) => {
                setSuffix(value);
                if (errors.suffix) {
                  setErrors({ ...errors, suffix: undefined });
                }
              }}
              enabled={!isLoading}
              style={styles.picker}
            >
              <Picker.Item label="None" value="None" />
              <Picker.Item label="Jr." value="Jr." />
              <Picker.Item label="Sr." value="Sr." />
              <Picker.Item label="III" value="III" />
            </Picker>
          </View>
          {errors.suffix && <Text style={styles.errorText}>{errors.suffix}</Text>}
        </View>

        {/* Grade Level Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Grade Level <Text style={styles.required}>*</Text>
          </Text>
          {preferencesState.state === 'loading' ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#059669" />
              <Text style={styles.loadingText}>Loading preferences...</Text>
            </View>
          ) : preferencesState.state === 'error' ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>
                ❌ {preferencesState.errorMessage}
              </Text>
              {preferencesState.canRetry && (
                <TouchableOpacity 
                  style={styles.retryButton} 
                  onPress={handleRetryPreferences}
                  disabled={isLoading}
                >
                  <Text style={styles.retryButtonText}>
                    🔄 Retry ({retryCount > 0 ? `Attempt ${retryCount + 1}` : 'Try Again'})
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity 
                style={styles.settingsButton} 
                onPress={handleNavigateToSettings}
                disabled={isLoading}
              >
                <Text style={styles.settingsButtonText}>
                  ⚙️ Go to Settings
                </Text>
              </TouchableOpacity>
            </View>
          ) : preferencesState.state === 'empty' ? (
            <View style={styles.warningContainer}>
              <Text style={styles.warningText}>
                ⚠️ {preferencesState.errorMessage}
              </Text>
              <TouchableOpacity 
                style={styles.settingsButton} 
                onPress={handleNavigateToSettings}
                disabled={isLoading}
              >
                <Text style={styles.settingsButtonText}>
                  ⚙️ Configure Preferences
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.pickerContainer, errors.grade_level ? styles.pickerError : null]}>
              <Picker
                selectedValue={gradeLevel}
                onValueChange={handleGradeLevelChange}
                enabled={!isLoading}
                style={styles.picker}
              >
                <Picker.Item label="Select grade level..." value="" />
                {preferencesState.preferences.map((pref) => (
                  <Picker.Item 
                    key={pref.grade} 
                    label={`Grade ${pref.grade}`} 
                    value={pref.grade} 
                  />
                ))}
              </Picker>
            </View>
          )}
          {errors.grade_level && <Text style={styles.errorText}>{errors.grade_level}</Text>}
        </View>

        {/* Section Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Section <Text style={styles.required}>*</Text>
          </Text>
          {preferencesState.state === 'loading' ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#059669" />
            </View>
          ) : preferencesState.state === 'error' || preferencesState.state === 'empty' ? (
            <View style={styles.disabledContainer}>
              <Text style={styles.disabledText}>
                Configure preferences first to select sections
              </Text>
            </View>
          ) : !gradeLevel ? (
            <View style={styles.disabledContainer}>
              <Text style={styles.disabledText}>
                Please select a grade level first
              </Text>
            </View>
          ) : availableSections.length === 0 ? (
            <View style={styles.warningContainer}>
              <Text style={styles.warningText}>
                ⚠️ No sections configured for this grade level
              </Text>
              <TouchableOpacity 
                style={styles.settingsButton} 
                onPress={handleNavigateToSettings}
                disabled={isLoading}
              >
                <Text style={styles.settingsButtonText}>
                  ⚙️ Update Preferences
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[styles.pickerContainer, errors.section ? styles.pickerError : null]}>
              <Picker
                selectedValue={section}
                onValueChange={(value) => {
                  setSection(value);
                  if (errors.section) {
                    setErrors({ ...errors, section: undefined });
                  }
                }}
                enabled={!isLoading && !!gradeLevel}
                style={styles.picker}
              >
                <Picker.Item label="Select section..." value="" />
                {availableSections.map((sec) => (
                  <Picker.Item key={sec} label={sec} value={sec} />
                ))}
              </Picker>
            </View>
          )}
          {errors.section && <Text style={styles.errorText}>{errors.section}</Text>}
        </View>

        {/* Sex/Gender Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Sex/Gender <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.radioGroup}>
            <TouchableOpacity
              style={[
                styles.radioButton,
                sex === 'Male' && styles.radioButtonSelected,
                errors.sex && styles.radioButtonError,
              ]}
              onPress={() => {
                setSex('Male');
                if (errors.sex) {
                  setErrors({ ...errors, sex: undefined });
                }
              }}
              disabled={isLoading}
            >
              <View style={styles.radioCircle}>
                {sex === 'Male' && <View style={styles.radioCircleSelected} />}
              </View>
              <Text style={[
                styles.radioText,
                sex === 'Male' && styles.radioTextSelected,
              ]}>
                Male
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.radioButton,
                sex === 'Female' && styles.radioButtonSelected,
                errors.sex && styles.radioButtonError,
              ]}
              onPress={() => {
                setSex('Female');
                if (errors.sex) {
                  setErrors({ ...errors, sex: undefined });
                }
              }}
              disabled={isLoading}
            >
              <View style={styles.radioCircle}>
                {sex === 'Female' && <View style={styles.radioCircleSelected} />}
              </View>
              <Text style={[
                styles.radioText,
                sex === 'Female' && styles.radioTextSelected,
              ]}>
                Female
              </Text>
            </TouchableOpacity>
          </View>
          {errors.sex && <Text style={styles.errorText}>{errors.sex}</Text>}
        </View>

        {/* Age Field */}
        <View style={styles.fieldContainer}>
          <Text style={styles.label}>
            Age <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={[styles.input, errors.age ? styles.inputError : null]}
            value={age}
            onChangeText={(text) => {
              setAge(text);
              if (errors.age) {
                setErrors({ ...errors, age: undefined });
              }
            }}
            placeholder="Enter age"
            placeholderTextColor="#9ca3af"
            keyboardType="numeric"
            editable={!isLoading}
          />
          {errors.age && <Text style={styles.errorText}>{errors.age}</Text>}
        </View>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
          onPress={handleSubmit}
          disabled={isLoading}
        >
          <Text style={styles.submitButtonText}>
            {isLoading 
              ? (isEditMode ? 'Updating Student...' : 'Adding Student...') 
              : (isEditMode ? 'Update Student' : 'Add Student')
            }
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  fieldContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  required: {
    color: '#dc2626',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  inputError: {
    borderColor: '#dc2626',
  },
  errorText: {
    color: '#dc2626',
    fontSize: 14,
    marginTop: 4,
  },
  pickerContainer: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    overflow: 'hidden',
  },
  pickerError: {
    borderColor: '#dc2626',
  },
  picker: {
    height: 50,
    width: '100%',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: '#6b7280',
  },
  warningContainer: {
    padding: 12,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#fbbf24',
  },
  warningText: {
    fontSize: 14,
    color: '#92400e',
  },
  errorContainer: {
    padding: 12,
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  disabledContainer: {
    padding: 12,
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d1d5db',
  },
  disabledText: {
    fontSize: 14,
    color: '#6b7280',
    fontStyle: 'italic',
  },
  submitButton: {
    backgroundColor: '#059669',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 12,
  },
  submitButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  radioGroup: {
    flexDirection: 'row',
    gap: 12,
  },
  radioButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#d1d5db',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  radioButtonSelected: {
    borderColor: '#059669',
    backgroundColor: '#ecfdf5',
  },
  radioButtonError: {
    borderColor: '#dc2626',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#d1d5db',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  radioCircleSelected: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#059669',
  },
  radioText: {
    fontSize: 16,
    color: '#6b7280',
  },
  radioTextSelected: {
    color: '#059669',
    fontWeight: '600',
  },
  retryButton: {
    backgroundColor: '#f59e0b',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
    alignItems: 'center',
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  settingsButton: {
    backgroundColor: '#059669',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
    alignItems: 'center',
  },
  settingsButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});
