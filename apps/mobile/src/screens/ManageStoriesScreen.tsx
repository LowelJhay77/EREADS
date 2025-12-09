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
  Modal,
} from 'react-native';
import { checkSession } from '../api/authApi';
import {
  getCustomStories,
  createCustomStory,
  updateCustomStory,
  deleteCustomStory,
  Story,
} from '../api/storiesApi';
import { analyzeError } from '../utils/networkHelpers';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import OfflineIndicator from '../components/OfflineIndicator';

interface StoryFormData {
  title: string;
  content: string;
  language: string;
  gradeLevel: string;
}

export default function ManageStoriesScreen() {
  const { isOffline } = useNetworkStatus();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState('');
  const [stories, setStories] = useState<Story[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingStory, setEditingStory] = useState<Story | null>(null);
  const [formData, setFormData] = useState<StoryFormData>({
    title: '',
    content: '',
    language: 'English',
    gradeLevel: '1',
  });

  const availableLanguages = ['English', 'Filipino', 'Cebuano'];
  const availableGrades = ['1', '2', '3', '4', '5', '6'];

  useEffect(() => {
    loadStories();
  }, []);

  const loadStories = async () => {
    try {
      const { user, error: sessionError } = await checkSession();
      if (sessionError || !user) {
        Alert.alert('Error', 'No active session');
        return;
      }

      setUserId(user.id);

      const { stories: fetchedStories, error } = await getCustomStories(user.id);
      if (error) {
        const { userMessage } = analyzeError(error);
        Alert.alert('Error', userMessage);
      } else {
        setStories(fetchedStories);
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (story?: Story) => {
    if (story) {
      setEditingStory(story);
      setFormData({
        title: story.title,
        content: story.content,
        language: story.language,
        gradeLevel: story.grade_level,
      });
    } else {
      setEditingStory(null);
      setFormData({
        title: '',
        content: '',
        language: 'English',
        gradeLevel: '1',
      });
    }
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    setEditingStory(null);
    setFormData({
      title: '',
      content: '',
      language: 'English',
      gradeLevel: '1',
    });
  };

  const handleSaveStory = async () => {
    if (!formData.title.trim()) {
      Alert.alert('Error', 'Please enter a title');
      return;
    }

    if (!formData.content.trim()) {
      Alert.alert('Error', 'Please enter story content');
      return;
    }

    setSaving(true);
    try {
      if (editingStory) {
        // Update existing story
        const { error } = await updateCustomStory(
          editingStory.id,
          userId,
          formData.title.trim(),
          formData.content.trim(),
          formData.language,
          formData.gradeLevel,
          editingStory.title
        );

        if (error) {
          const { userMessage } = analyzeError(error);
          Alert.alert('Error', userMessage);
        } else {
          Alert.alert('Success', 'Story updated successfully');
          handleCloseModal();
          loadStories();
        }
      } else {
        // Create new story
        const { error } = await createCustomStory(
          userId,
          formData.title.trim(),
          formData.content.trim(),
          formData.language,
          formData.gradeLevel
        );

        if (error) {
          const { userMessage } = analyzeError(error);
          Alert.alert('Error', userMessage);
        } else {
          Alert.alert('Success', 'Story created successfully');
          handleCloseModal();
          loadStories();
        }
      }
    } catch (err) {
      const errorObj = err as Error;
      const { userMessage } = analyzeError(errorObj);
      Alert.alert('Error', userMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStory = (story: Story) => {
    Alert.alert(
      'Delete Story',
      `Are you sure you want to delete "${story.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await deleteCustomStory(
                story.id,
                userId,
                story.title,
                story.grade_level
              );

              if (error) {
                const { userMessage } = analyzeError(error);
                Alert.alert('Error', userMessage);
              } else {
                Alert.alert('Success', 'Story deleted successfully');
                loadStories();
              }
            } catch (err) {
              const errorObj = err as Error;
              const { userMessage } = analyzeError(errorObj);
              Alert.alert('Error', userMessage);
            }
          },
        },
      ]
    );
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
        <View style={styles.header}>
          <Text style={styles.title}>My Custom Stories</Text>
          <TouchableOpacity
            style={[styles.addButton, isOffline && styles.addButtonDisabled]}
            onPress={() => handleOpenModal()}
            disabled={isOffline}
          >
            <Text style={styles.addButtonText}>+ Add Story</Text>
          </TouchableOpacity>
        </View>

        {stories.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No custom stories yet</Text>
            <Text style={styles.emptyStateSubtext}>
              Create your first custom story to get started
            </Text>
          </View>
        ) : (
          stories.map(story => (
            <View key={story.id} style={styles.storyCard}>
              <View style={styles.storyHeader}>
                <Text style={styles.storyTitle}>{story.title}</Text>
                <View style={styles.storyActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleOpenModal(story)}
                    disabled={isOffline}
                  >
                    <Text style={styles.actionButtonText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.deleteButton]}
                    onPress={() => handleDeleteStory(story)}
                    disabled={isOffline}
                  >
                    <Text style={[styles.actionButtonText, styles.deleteButtonText]}>
                      Delete
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.storyMeta}>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Language:</Text>
                  <Text style={styles.metaValue}>{story.language}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Grade:</Text>
                  <Text style={styles.metaValue}>{story.grade_level}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Words:</Text>
                  <Text style={styles.metaValue}>{story.word_count}</Text>
                </View>
              </View>

              <Text style={styles.storyPreview} numberOfLines={3}>
                {story.content}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingStory ? 'Edit Story' : 'Add New Story'}
            </Text>
            <TouchableOpacity onPress={handleCloseModal}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter story title"
              value={formData.title}
              onChangeText={text => setFormData({ ...formData, title: text })}
            />

            <Text style={styles.label}>Language *</Text>
            <View style={styles.pickerContainer}>
              {availableLanguages.map(lang => (
                <TouchableOpacity
                  key={lang}
                  style={[
                    styles.pickerButton,
                    formData.language === lang && styles.pickerButtonSelected,
                  ]}
                  onPress={() => setFormData({ ...formData, language: lang })}
                >
                  <Text
                    style={[
                      styles.pickerButtonText,
                      formData.language === lang && styles.pickerButtonTextSelected,
                    ]}
                  >
                    {lang}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Grade Level *</Text>
            <View style={styles.pickerContainer}>
              {availableGrades.map(grade => (
                <TouchableOpacity
                  key={grade}
                  style={[
                    styles.pickerButton,
                    formData.gradeLevel === grade && styles.pickerButtonSelected,
                  ]}
                  onPress={() => setFormData({ ...formData, gradeLevel: grade })}
                >
                  <Text
                    style={[
                      styles.pickerButtonText,
                      formData.gradeLevel === grade && styles.pickerButtonTextSelected,
                    ]}
                  >
                    {grade}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Story Content *</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Enter the story content..."
              value={formData.content}
              onChangeText={text => setFormData({ ...formData, content: text })}
              multiline
              numberOfLines={10}
              textAlignVertical="top"
            />

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSaveStory}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveButtonText}>
                  {editingStory ? 'Update Story' : 'Create Story'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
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
  },
  content: {
    flex: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
  },
  addButton: {
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addButtonDisabled: {
    opacity: 0.6,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#9ca3af',
  },
  storyCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  storyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  storyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    flex: 1,
    marginRight: 12,
  },
  storyActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#dbeafe',
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
  deleteButton: {
    backgroundColor: '#fee2e2',
  },
  deleteButtonText: {
    color: '#dc2626',
  },
  storyMeta: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 12,
  },
  metaItem: {
    flexDirection: 'row',
    gap: 4,
  },
  metaLabel: {
    fontSize: 12,
    color: '#6b7280',
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  storyPreview: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
  },
  closeButton: {
    fontSize: 28,
    color: '#6b7280',
    fontWeight: '300',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e5e7eb',
  },
  pickerButtonSelected: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  pickerButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  pickerButtonTextSelected: {
    color: '#2563eb',
  },
  textArea: {
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    minHeight: 200,
  },
  saveButton: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 40,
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
