import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { checkSession } from '../api/authApi';
import { getPreferences, upsertPreferences } from '../api/settingsApi';
import { getStudentsByTeacher } from '../api/studentApi';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';

export default function PreferencesScreen() {
  const { isOffline } = useNetworkStatus();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState('');
  const [gradeSections, setGradeSections] = useState<{ [grade: string]: string[] }>({});
  const [existingGrades, setExistingGrades] = useState<Set<string>>(new Set());
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null);

  const availableGrades = ['1', '2', '3', '4', '5', '6'];
  const availableSections = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      console.log('📋 Loading preferences data...');
      const { user, error: sessionError } = await checkSession();
      
      if (sessionError || !user) {
        console.error('❌ Session error:', sessionError);
        Alert.alert('Error', 'No active session');
        return;
      }

      console.log('✅ User session found:', user.id);
      console.log('   Email:', user.email);
      console.log('   Role:', user.role);
      setUserId(user.id);

      // Load preferences
      console.log('📋 Loading existing preferences...');
      const { preferences, error: prefsError } = await getPreferences(user.id);
      
      if (prefsError) {
        console.log('⚠️  No preferences found, using defaults');
        console.log('   Error:', prefsError.message);
      } else if (preferences && preferences.grade_sections) {
        console.log('✅ Loaded preferences:', JSON.stringify(preferences.grade_sections, null, 2));
        // Handle both array and object formats
        let gradeSectionsObj: { [grade: string]: string[] } = {};
        
        if (Array.isArray(preferences.grade_sections)) {
          // Convert array format from API to object format for UI
          // From: [{ grade: "1", sections: ["A", "B"] }]
          // To: { "1": ["A", "B"] }
          preferences.grade_sections.forEach(gs => {
            gradeSectionsObj[gs.grade] = gs.sections;
          });
        } else {
          // Already in object format
          gradeSectionsObj = preferences.grade_sections as { [grade: string]: string[] };
        }
        
        setGradeSections(gradeSectionsObj);
      } else {
        console.log('ℹ️  No existing preferences');
      }

      // Load existing students to check which grades have students
      const { students, error: studentsError } = await getStudentsByTeacher(user.id);
      if (!studentsError && students) {
        const grades = new Set(students.map(s => s.grade_level));
        setExistingGrades(grades);
        console.log('✅ Found students in grades:', Array.from(grades).join(', '));
      }
    } catch (err) {
      console.error('❌ Error loading data:', err);
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleGrade = (grade: string) => {
    const newGradeSections = { ...gradeSections };

    if (newGradeSections[grade]) {
      // Check if students exist in this grade
      if (existingGrades.has(grade)) {
        Alert.alert(
          'Cannot Remove Grade',
          `You have students in Grade ${grade}. Please remove or reassign them first.`
        );
        return;
      }
      delete newGradeSections[grade];
    } else {
      newGradeSections[grade] = [];
    }

    setGradeSections(newGradeSections);
  };

  const handleToggleSection = (grade: string, section: string) => {
    const sections = gradeSections[grade] || [];
    
    if (sections.includes(section)) {
      // Remove section
      setGradeSections({
        ...gradeSections,
        [grade]: sections.filter(s => s !== section),
      });
    } else {
      // Add section
      setGradeSections({
        ...gradeSections,
        [grade]: [...sections, section].sort(), // Keep sections sorted
      });
    }
  };

  const handleRemoveSection = (grade: string, section: string) => {
    const sections = gradeSections[grade] || [];
    setGradeSections({
      ...gradeSections,
      [grade]: sections.filter(s => s !== section),
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Convert gradeSections object to array format expected by API
      // From: { "1": ["A", "B"], "3": ["C"] }
      // To: [{ grade: "1", sections: ["A", "B"] }, { grade: "3", sections: ["C"] }]
      const gradeSectionsArray = Object.entries(gradeSections).map(([grade, sections]) => ({
        grade,
        sections,
      }));

      console.log('💾 Saving preferences...');
      console.log('User ID:', userId);
      console.log('Grade Sections:', JSON.stringify(gradeSectionsArray, null, 2));

      const { preferences, error } = await upsertPreferences(userId, gradeSectionsArray);

      if (error) {
        console.error('❌ Error saving preferences:', error);
        console.error('Error message:', error.message);
        console.error('Error details:', JSON.stringify(error, null, 2));
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
      } else {
        console.log('✅ Preferences saved successfully!');
        console.log('Saved data:', JSON.stringify(preferences, null, 2));
        Alert.alert('Success', 'Preferences saved successfully');
      }
    } catch (err) {
      console.error('❌ Unexpected error:', err);
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#059669" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* <OfflineIndicator isOffline={isOffline} /> */}

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Select Grades</Text>
        <View style={styles.gradesGrid}>
          {availableGrades.map(grade => {
            const isSelected = !!gradeSections[grade];
            const hasStudents = existingGrades.has(grade);

            return (
              <TouchableOpacity
                key={grade}
                style={[
                  styles.gradeButton,
                  isSelected && styles.gradeButtonSelected,
                  hasStudents && styles.gradeButtonLocked,
                ]}
                onPress={() => handleToggleGrade(grade)}
              >
                <Text
                  style={[
                    styles.gradeButtonText,
                    isSelected && styles.gradeButtonTextSelected,
                  ]}
                >
                  Grade {grade}
                </Text>
                {hasStudents && <Text style={styles.lockIcon}>🔒</Text>}
              </TouchableOpacity>
            );
          })}
        </View>

        {Object.keys(gradeSections).length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Manage Sections</Text>
            {Object.entries(gradeSections).map(([grade, sections]) => (
              <View key={grade} style={styles.gradeSection}>
                <Text style={styles.gradeSectionTitle}>Grade {grade} - Select Sections</Text>

                <View style={styles.sectionsGrid}>
                  {availableSections.map(section => {
                    const isSelected = sections.includes(section);
                    
                    return (
                      <TouchableOpacity
                        key={section}
                        style={[
                          styles.sectionButton,
                          isSelected && styles.sectionButtonSelected,
                        ]}
                        onPress={() => handleToggleSection(grade, section)}
                      >
                        <Text
                          style={[
                            styles.sectionButtonText,
                            isSelected && styles.sectionButtonTextSelected,
                          ]}
                        >
                          {section}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {sections.length > 0 && (
                  <Text style={styles.selectedSectionsText}>
                    Selected: {sections.join(', ')}
                  </Text>
                )}
              </View>
            ))}
          </>
        )}

        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving || isOffline}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Save Preferences</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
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
  },
  content: {
    flex: 1,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
    marginTop: 8,
  },
  gradesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  gradeButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    minWidth: 100,
    alignItems: 'center',
  },
  gradeButtonSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  gradeButtonLocked: {
    backgroundColor: '#fef3c7',
    borderColor: '#f59e0b',
  },
  gradeButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  gradeButtonTextSelected: {
    color: '#2563eb',
  },
  lockIcon: {
    fontSize: 12,
    marginTop: 4,
  },
  gradeSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  gradeSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  sectionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  sectionButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
    minWidth: 50,
    alignItems: 'center',
  },
  sectionButtonSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  sectionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  sectionButtonTextSelected: {
    color: '#2563eb',
  },
  selectedSectionsText: {
    fontSize: 14,
    color: '#059669',
    fontWeight: '500',
    marginTop: 4,
  },
  saveButton: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
