import { useState, useEffect } from 'react';
import { syncWithSupabase } from '@/lib/rxdb';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export const useOffline = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();

  // Enhanced connectivity detection
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setSyncError(null);
      
      // Auto-sync when coming back online with better error handling
      if (user?.id) {
        setIsSyncing(true);
        try {
          await syncWithSupabase(user.id);
          setLastSyncTime(new Date());
          // Minimal sync success - no toast needed
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown sync error';
          setSyncError(errorMessage);
          console.error('Auto-sync failed:', error);
          toast({
            title: "Sync Failed",
            description: "Failed to sync data. Your work is saved locally.",
            variant: "destructive",
          });
        } finally {
          setIsSyncing(false);
        }
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      // Minimal offline notification - handled by OfflineIndicator
    };

    // Enhanced connection checking
    const checkConnection = async () => {
      try {
        const response = await fetch('/favicon.ico', {
          method: 'HEAD',
          cache: 'no-cache'
        });
        return response.ok;
      } catch {
        return false;
      }
    };

    // Periodic connection check (every 30 seconds when offline)
    const connectionInterval = setInterval(async () => {
      if (!isOnline) {
        const actuallyOnline = await checkConnection();
        if (actuallyOnline && !isOnline) {
          handleOnline();
        }
      }
    }, 30000);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(connectionInterval);
    };
  }, [user?.id, isOnline, toast]);

  const manualSync = async () => {
    if (!user?.id) {
      toast({
        title: "Authentication Required",
        description: "Please log in to sync your data.",
        variant: "destructive",
      });
      return;
    }
    
    if (!isOnline) {
      toast({
        title: "No Internet Connection",
        description: "Please connect to the internet to sync your data.",
        variant: "destructive",
      });
      return;
    }
    
    setIsSyncing(true);
    setSyncError(null);
    
    try {
      await syncWithSupabase(user.id);
      setLastSyncTime(new Date());
      toast({
        title: "Synced",
        description: "",
        duration: 1000,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown sync error';
      setSyncError(errorMessage);
      console.error('Manual sync failed:', error);
      toast({
        title: "Sync Failed",
        description: errorMessage,
        variant: "destructive",
      });
      throw error;
    } finally {
      setIsSyncing(false);
    }
  };

  // Auto-sync on app focus when online
  useEffect(() => {
    const handleFocus = () => {
      if (isOnline && user?.id && !isSyncing) {
        // Auto-sync after 5 minutes of inactivity
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
        if (!lastSyncTime || lastSyncTime < fiveMinutesAgo) {
          manualSync();
        }
      }
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isOnline, user?.id, isSyncing, lastSyncTime]);

  return {
    isOnline,
    isSyncing,
    lastSyncTime,
    syncError,
    manualSync
  };
};