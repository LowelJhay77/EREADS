import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Story } from '../types/assessment';

interface StoryDisplayProps {
  story: Story;
  showMetadata?: boolean;
}

export default function StoryDisplay({ story, showMetadata = true }: StoryDisplayProps) {
  return (
    <View style={styles.container}>
      {showMetadata && (
        <View style={styles.metadataContainer}>
          <Text style={styles.title}>{story.title}</Text>
          <View style={styles.metadataRow}>
            <View style={styles.metadataItem}>
              <Text style={styles.metadataLabel}>Grade Level:</Text>
              <Text style={styles.metadataValue}>{story.grade_level}</Text>
            </View>
            <View style={styles.metadataItem}>
              <Text style={styles.metadataLabel}>Category:</Text>
              <Text style={styles.metadataValue}>{story.language_category}</Text>
            </View>
            <View style={styles.metadataItem}>
              <Text style={styles.metadataLabel}>Words:</Text>
              <Text style={styles.metadataValue}>{story.word_count}</Text>
            </View>
          </View>
        </View>
      )}

      <ScrollView style={styles.contentContainer} showsVerticalScrollIndicator={true}>
        <Text style={styles.content}>{story.content}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  metadataContainer: {
    padding: 16,
    backgroundColor: '#f5f5f5',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
  metadataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  metadataItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    marginBottom: 4,
  },
  metadataLabel: {
    fontSize: 12,
    color: '#666',
    marginRight: 4,
  },
  metadataValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#333',
  },
  contentContainer: {
    flex: 1,
    padding: 16,
  },
  content: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    textAlign: 'justify',
  },
});
