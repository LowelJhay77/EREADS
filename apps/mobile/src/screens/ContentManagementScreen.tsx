import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { 
  getGlobalStories, 
  createGlobalStory, 
  updateGlobalStory, 
  deleteGlobalStory,
  Story 
} from '../api/storiesApi';
import { supabase } from '../api/supabaseClient';

interface StoryFormData {
  title: string;
  content: string;
  language: string;
  grade_level: string;
}

export default function ContentManagementScreen() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingStory, setEditingStory] = useState<Story | null>(null);
  const [formData, setFormData] = useState<StoryFormData>({
    title: '',
    content: '',
    language: '',
    grade_level: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadStories();
  }, []);

  const loadStories = async () => {
    try {
      setError(null);
      const { stories: data, error: fetchError } = await getGlobalStories();
      
      if (fetchError) {
        setError('Failed to load stories. Please try again.');
        console.error('Error loading stories:', fetchError);
        return;
      }

      setStories(data || []);
    } catch (err) {
      setError('An unexpected error occurred.');
      console.error('Exception loading stories:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadStories();
  };

  const toggleExpanded = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const openAddModal = () => {
    setEditingStory(null);
    setFormData({
      title: '',
      content: '',
      language: '',
      grade_level: '',
    });
    setModalVisible(true);
  };

  const openEditModal = (story: Story) => {
    setEditingStory(story);
    setFormData({
      title: story.title,
      content: story.content,
      language: story.language,
      grade_level: story.grade_level,
    });
    setModalVisible(true);
  };

  const closeModal = () => {
    setModalVisible(false);
    setEditingStory(null);
    setFormData({
      title: '',
      content: '',
      language: '',
      grade_level: '',
    });
  };

  const handleSave = async () => {
    // Validate form
    if (!formData.title.trim() || !formData.content.trim() || !formData.language.trim() || !formData.grade_level.trim()) {
      Alert.alert('Validation Error', 'All fields are required.');
      return;
    }

    setSaving(true);
    try {
      // Get current admin user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'User not authenticated.');
        setSaving(false);
        return;
      }

      if (editingStory) {
        // Update existing story
        const { error: updateError } = await updateGlobalStory(
          user.id,
          user.email || '',
          editingStory.id,
          formData.title,
          formData.content,
          formData.language,
          formData.grade_level
        );

        if (updateError) {
          Alert.alert('Error', 'Failed to update story. Please try again.');
          console.error('Error updating story:', updateError);
          setSaving(false);
          return;
        }

        Alert.alert('Success', 'Story updated successfully.');
      } else {
        // Create new story
        const { error: createError } = await createGlobalStory(
          user.id,
          user.email || '',
          formData.title,
          formData.content,
          formData.language,
          formData.grade_level
        );

        if (createError) {
          Alert.alert('Error', 'Failed to create story. Please try again.');
          console.error('Error creating story:', createError);
          setSaving(false);
          return;
        }

        Alert.alert('Success', 'Story created successfully.');
      }

      closeModal();
      loadStories();
    } catch (err) {
      Alert.alert('Error', 'An unexpected error occurred.');
      console.error('Exception saving story:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (story: Story) => {
    Alert.alert(
      'Confirm Deletion',
      `Are you sure you want to delete "${story.title}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Get current admin user
              const { data: { user } } = await supabase.auth.getUser();
              if (!user) {
                Alert.alert('Error', 'User not authenticated.');
                return;
              }

              const { error: deleteError } = await deleteGlobalStory(
                user.id,
                user.email || '',
                story.id,
                story.title,
                story.grade_level
              );

              if (deleteError) {
                Alert.alert('Error', 'Failed to delete story. Please try again.');
                console.error('Error deleting story:', deleteError);
                return;
              }

              Alert.alert('Success', 'Story deleted successfully.');
              loadStories();
            } catch (err) {
              Alert.alert('Error', 'An unexpected error occurred.');
              console.error('Exception deleting story:', err);
            }
          },
        },
      ]
    );
  };

  const renderStoryItem = ({ item }: { item: Story }) => {
    const isExpanded = expandedId === item.id;
    
    return (
      <View style={styles.storyCard}>
        <TouchableOpacity
          onPress={() => toggleExpanded(item.id)}
          activeOpacity={0.7}
        >
          <View style={styles.storyHeader}>
            <View style={styles.storyHeaderLeft}>
              <Text style={styles.storyTitle}>{item.title}</Text>
              <View style={styles.metadataRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>Grade {item.grade_level}</Text>
                </View>
                <View style={[styles.badge, styles.languageBadge]}>
                  <Text style={styles.badgeText}>{item.language}</Text>
                </View>
              </View>
            </View>
            <Text style={styles.expandIcon}>{isExpanded ? '▼' : '▶'}</Text>
          </View>
          
          <Text style={styles.wordCount}>
            {item.word_count} words
          </Text>

          {isExpanded && (
            <View style={styles.expandedContent}>
              <Text style={styles.contentLabel}>Story Content:</Text>
              <Text style={styles.storyContent}>{item.content}</Text>
              {item.created_at && (
                <Text style={styles.createdDate}>
                  Added: {new Date(item.created_at).toLocaleDateString()}
                </Text>
              )}
            </View>
          )}
        </TouchableOpacity>

        {isExpanded && (
          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionButton, styles.editButton]}
              onPress={() => openEditModal(item)}
            >
              <Text style={styles.actionButtonText}>✏️ Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, styles.deleteButton]}
              onPress={() => handleDelete(item)}
            >
              <Text style={styles.actionButtonText}>🗑️ Delete</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Loading stories...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>⚠️</Text>
        <Text style={styles.errorMessage}>{error}</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.addButton}
          onPress={openAddModal}
        >
          <Text style={styles.addButtonText}>+ Add Global Story</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={stories}
        renderItem={renderStoryItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2563eb']}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📚</Text>
            <Text style={styles.emptyText}>No global stories found</Text>
            <Text style={styles.emptySubtext}>Tap "Add Global Story" to create one</Text>
          </View>
        }
      />

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={closeModal}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {editingStory ? 'Edit Global Story' : 'Add Global Story'}
            </Text>
            <TouchableOpacity onPress={closeModal}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <Text style={styles.label}>Title *</Text>
            <TextInput
              style={styles.input}
              value={formData.title}
              onChangeText={(text) => setFormData({ ...formData, title: text })}
              placeholder="Enter story title"
              placeholderTextColor="#9ca3af"
            />

            <Text style={styles.label}>Content *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.content}
              onChangeText={(text) => setFormData({ ...formData, content: text })}
              placeholder="Enter story content"
              placeholderTextColor="#9ca3af"
              multiline
              numberOfLines={10}
              textAlignVertical="top"
            />

            <Text style={styles.label}>Language *</Text>
            <TextInput
              style={styles.input}
              value={formData.language}
              onChangeText={(text) => setFormData({ ...formData, language: text })}
              placeholder="e.g., English, Filipino"
              placeholderTextColor="#9ca3af"
            />

            <Text style={styles.label}>Grade Level *</Text>
            <TextInput
              style={styles.input}
              value={formData.grade_level}
              onChangeText={(text) => setFormData({ ...formData, grade_level: text })}
              placeholder="e.g., 1, 2, 3"
              placeholderTextColor="#9ca3af"
              keyboardType="numeric"
            />

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.saveButtonText}>
                  {editingStory ? 'Update Story' : 'Create Story'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    padding: 20,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6b7280',
  },
  errorText: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorMessage: {
    fontSize: 16,
    color: '#ef4444',
    textAlign: 'center',
  },
  header: {
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  addButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  storyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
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
    marginBottom: 8,
  },
  storyHeaderLeft: {
    flex: 1,
  },
  storyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  metadataRow: {
    flexDirection: 'row',
    gap: 8,
  },
  badge: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  languageBadge: {
    backgroundColor: '#fef3c7',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1f2937',
  },
  expandIcon: {
    fontSize: 16,
    color: '#6b7280',
    marginLeft: 8,
  },
  wordCount: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  expandedContent: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  contentLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
  },
  storyContent: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 22,
    marginBottom: 12,
  },
  createdDate: {
    fontSize: 12,
    color: '#9ca3af',
    fontStyle: 'italic',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  editButton: {
    backgroundColor: '#3b82f6',
  },
  deleteButton: {
    backgroundColor: '#ef4444',
  },
  actionButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#6b7280',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1f2937',
  },
  closeButton: {
    fontSize: 24,
    color: '#6b7280',
    paddingHorizontal: 8,
  },
  modalContent: {
    flex: 1,
    padding: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  textArea: {
    minHeight: 150,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
  },
  saveButtonDisabled: {
    backgroundColor: '#9ca3af',
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
