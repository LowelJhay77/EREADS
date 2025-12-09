import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { 
  getTrashItems, 
  restoreAssessment, 
  restoreStudent, 
  permanentlyDeleteAssessment, 
  permanentlyDeleteStudent,
  getTrashStatistics,
  purgeOldDeletedItems,
  TrashItem 
} from '../api/trashService';

const TrashScreen: React.FC = () => {
  const { user } = useAuth();
  const [trashItems, setTrashItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statistics, setStatistics] = useState({
    totalItems: 0,
    assessmentCount: 0,
    studentCount: 0,
    oldestItem: null as string | null
  });

  const loadTrashItems = async () => {
    if (!user?.id) return;

    try {
      const { items, error } = await getTrashItems(user.id);
      if (error) {
        Alert.alert('Error', `Failed to load trash items: ${error.message}`);
        return;
      }

      setTrashItems(items);

      // Load statistics
      const { totalItems, assessmentCount, studentCount, oldestItem, error: statsError } = 
        await getTrashStatistics(user.id);
      
      if (!statsError) {
        setStatistics({ totalItems, assessmentCount, studentCount, oldestItem });
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load trash items');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadTrashItems();
  }, [user?.id]);

  const handleRestore = async (item: TrashItem) => {
    Alert.alert(
      'Restore Item',
      `Are you sure you want to restore this ${item.type}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Restore',
          onPress: async () => {
            try {
              let error: Error | null = null;
              
              if (item.type === 'assessment') {
                const result = await restoreAssessment(item.id);
                error = result.error;
              } else {
                const result = await restoreStudent(item.id);
                error = result.error;
              }

              if (error) {
                Alert.alert('Error', `Failed to restore ${item.type}: ${error.message}`);
                return;
              }

              Alert.alert('Success', `${item.type} restored successfully`);
              loadTrashItems(); // Refresh the list
            } catch (error) {
              Alert.alert('Error', `Failed to restore ${item.type}`);
            }
          }
        }
      ]
    );
  };

  const handlePermanentDelete = async (item: TrashItem) => {
    Alert.alert(
      'Permanent Delete',
      `Are you sure you want to permanently delete this ${item.type}? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Permanently',
          style: 'destructive',
          onPress: async () => {
            try {
              let error: Error | null = null;
              
              if (item.type === 'assessment') {
                const result = await permanentlyDeleteAssessment(item.id, true);
                error = result.error;
              } else {
                const result = await permanentlyDeleteStudent(item.id, true);
                error = result.error;
              }

              if (error) {
                Alert.alert('Error', `Failed to permanently delete ${item.type}: ${error.message}`);
                return;
              }

              Alert.alert('Success', `${item.type} permanently deleted`);
              loadTrashItems(); // Refresh the list
            } catch (error) {
              Alert.alert('Error', `Failed to permanently delete ${item.type}`);
            }
          }
        }
      ]
    );
  };

  const handlePurgeOldItems = async () => {
    Alert.alert(
      'Purge Old Items',
      'This will permanently delete all items that have been in trash for more than 30 days. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Purge',
          style: 'destructive',
          onPress: async () => {
            try {
              const { results, error } = await purgeOldDeletedItems(30);
              
              if (error) {
                Alert.alert('Error', `Failed to purge old items: ${error.message}`);
                return;
              }

              const totalPurged = results.reduce((sum, result) => sum + result.purged_count, 0);
              Alert.alert('Success', `Purged ${totalPurged} old items`);
              loadTrashItems(); // Refresh the list
            } catch (error) {
              Alert.alert('Error', 'Failed to purge old items');
            }
          }
        }
      ]
    );
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadTrashItems();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const renderTrashItem = ({ item }: { item: TrashItem }) => (
    <View style={styles.itemContainer}>
      <View style={styles.itemHeader}>
        <Text style={styles.itemName}>{item.name}</Text>
        <Text style={styles.itemType}>{item.type.toUpperCase()}</Text>
      </View>
      <Text style={styles.itemDate}>Deleted: {formatDate(item.deleted_at)}</Text>
      
      <View style={styles.actionButtons}>
        <TouchableOpacity
          style={[styles.button, styles.restoreButton]}
          onPress={() => handleRestore(item)}
        >
          <Text style={styles.restoreButtonText}>Restore</Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.button, styles.deleteButton]}
          onPress={() => handlePermanentDelete(item)}
        >
          <Text style={styles.deleteButtonText}>Delete Permanently</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading trash items...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Trash</Text>
        <Text style={styles.subtitle}>
          {statistics.totalItems} items ({statistics.assessmentCount} assessments, {statistics.studentCount} students)
        </Text>
      </View>

      {statistics.totalItems > 0 && (
        <View style={styles.actionBar}>
          <TouchableOpacity
            style={[styles.button, styles.purgeButton]}
            onPress={handlePurgeOldItems}
          >
            <Text style={styles.purgeButtonText}>Purge Old Items (30+ days)</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={trashItems}
        renderItem={renderTrashItem}
        keyExtractor={(item) => `${item.type}-${item.id}`}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No items in trash</Text>
            <Text style={styles.emptySubtext}>Deleted items will appear here</Text>
          </View>
        }
        contentContainerStyle={trashItems.length === 0 ? styles.emptyList : undefined}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  header: {
    backgroundColor: '#fff',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 5,
  },
  actionBar: {
    backgroundColor: '#fff',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  itemContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 15,
    marginVertical: 5,
    padding: 15,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#ff6b6b',
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 5,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  itemType: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ff6b6b',
    backgroundColor: '#ffe0e0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  itemDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 10,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
    flex: 1,
  },
  restoreButton: {
    backgroundColor: '#4CAF50',
  },
  restoreButtonText: {
    color: '#fff',
    fontWeight: '600',
    textAlign: 'center',
  },
  deleteButton: {
    backgroundColor: '#f44336',
  },
  deleteButtonText: {
    color: '#fff',
    fontWeight: '600',
    textAlign: 'center',
  },
  purgeButton: {
    backgroundColor: '#ff9800',
  },
  purgeButtonText: {
    color: '#fff',
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyList: {
    flexGrow: 1,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 5,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#999',
  },
});

export default TrashScreen;