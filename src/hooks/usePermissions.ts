import { useState, useEffect } from 'react';

interface PermissionStatus {
  microphone: 'granted' | 'denied' | 'prompt' | 'unknown';
}

export const usePermissions = () => {
  const [permissions, setPermissions] = useState<PermissionStatus>({
    microphone: 'unknown'
  });

  const checkMicrophonePermission = async () => {
    try {
      if (navigator.permissions) {
        const result = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setPermissions(prev => ({
          ...prev,
          microphone: result.state as 'granted' | 'denied' | 'prompt'
        }));
        
        result.addEventListener('change', () => {
          setPermissions(prev => ({
            ...prev,
            microphone: result.state as 'granted' | 'denied' | 'prompt'
          }));
        });
      }
    } catch (error) {
      console.warn('Permission API not supported:', error);
    }
  };

  const requestMicrophonePermission = async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Stop the stream immediately - we just needed permission
      stream.getTracks().forEach(track => track.stop());
      
      setPermissions(prev => ({
        ...prev,
        microphone: 'granted'
      }));
      
      return true;
    } catch (error) {
      console.error('Microphone permission denied:', error);
      setPermissions(prev => ({
        ...prev,
        microphone: 'denied'
      }));
      return false;
    }
  };

  useEffect(() => {
    checkMicrophonePermission();
  }, []);

  return {
    permissions,
    requestMicrophonePermission,
    checkMicrophonePermission
  };
};