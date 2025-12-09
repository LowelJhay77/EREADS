import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import LazyImage from './LazyImage';

interface ProfileDropdownProps {
  userName: string;
  userEmail: string;
  userRole: string;
  schoolName?: string;
  avatarUrl?: string | null;
  onSettings?: () => void;
}

interface AvatarProps {
  avatarUrl?: string | null;
  userName: string;
  size: 'small' | 'large';
}

const Avatar: React.FC<AvatarProps> = ({ avatarUrl, userName, size }) => {
  const [imageError, setImageError] = useState(false);

  const shouldShowImage = avatarUrl && !imageError;

  const avatarStyle = size === 'small' ? styles.avatar : styles.avatarLarge;
  const textStyle = size === 'small' ? styles.avatarText : styles.avatarTextLarge;
  const imageStyle = size === 'small' ? styles.avatarImage : styles.avatarImageLarge;

  if (shouldShowImage) {
    return (
      <View style={avatarStyle}>
        <LazyImage
          source={{ uri: avatarUrl }}
          style={imageStyle}
          resizeMode="cover"
          onError={() => setImageError(true)}
          placeholder={
            <ActivityIndicator
              size="small"
              color="#ffffff"
            />
          }
          placeholderColor="#2563eb"
          accessible={true}
          accessibilityLabel={`${userName}'s profile picture`}
        />
      </View>
    );
  }

  return (
    <View style={avatarStyle} accessible={true} accessibilityLabel={`${userName}'s initials`}>
      <Text style={textStyle}>
        {userName.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
};

export default function ProfileDropdown({
  userName,
  userEmail,
  userRole,
  schoolName,
  avatarUrl,
  onSettings,
}: ProfileDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { signOut } = useAuth();

  const handleLogout = async () => {
    setIsOpen(false);
    try {
      // Use AuthContext signOut method which will handle the logout process
      // and trigger the SIGNED_OUT event for proper navigation
      await signOut();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleSettings = () => {
    setIsOpen(false);
    if (onSettings) {
      onSettings();
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.trigger}
        onPress={() => setIsOpen(true)}
        activeOpacity={0.7}
      >
        <Avatar avatarUrl={avatarUrl} userName={userName} size="small" />
      </TouchableOpacity>

      <Modal
        visible={isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsOpen(false)}
      >
        <Pressable
          style={styles.overlay}
          onPress={() => setIsOpen(false)}
        >
          <View style={styles.dropdown}>
            <View style={styles.header}>
              <Avatar avatarUrl={avatarUrl} userName={userName} size="large" />
              <Text style={styles.userName}>{userName}</Text>
              <Text style={styles.userEmail}>{userEmail}</Text>
              {schoolName && (
                <Text style={styles.schoolName}>{schoolName}</Text>
              )}
              <View style={styles.roleBadge}>
                <Text style={styles.roleText}>{userRole.toUpperCase()}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            {onSettings && (
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleSettings}
                activeOpacity={0.7}
              >
                <Text style={styles.menuItemTextNormal}>⚙️ Settings</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleLogout}
              activeOpacity={0.7}
            >
              <Text style={styles.menuItemText}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  trigger: {
    padding: 4,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 60,
    paddingRight: 16,
  },
  dropdown: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    minWidth: 280,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  header: {
    padding: 20,
    alignItems: 'center',
  },
  avatarLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2563eb',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarTextLarge: {
    fontSize: 28,
    fontWeight: '600',
    color: '#ffffff',
  },
  avatarImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarImageLarge: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  userEmail: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  schoolName: {
    fontSize: 13,
    color: '#9ca3af',
    marginBottom: 12,
    fontStyle: 'italic',
  },
  roleBadge: {
    backgroundColor: '#dbeafe',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
  divider: {
    height: 1,
    backgroundColor: '#e5e7eb',
  },
  menuItem: {
    padding: 16,
    alignItems: 'center',
  },
  menuItemText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ef4444',
  },
  menuItemTextNormal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
});
