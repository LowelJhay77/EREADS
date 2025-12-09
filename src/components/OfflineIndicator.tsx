import React from 'react';
import { Wifi, WifiOff, RefreshCw, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOffline } from '@/hooks/useOffline';
import { useToast } from '@/hooks/use-toast';
import { formatDistanceToNow } from 'date-fns';

const OfflineIndicator = () => {
  const { isOnline, isSyncing, lastSyncTime, syncError, manualSync } = useOffline();
  const { toast } = useToast();

  const handleSync = async () => {
    try {
      await manualSync();
    } catch (error) {
      // Error handling is now done in the hook
    }
  };

  // Don't show indicator when online and not syncing (unless there's an error or recent sync)
  if (isOnline && !isSyncing && !syncError && !lastSyncTime) return null;

  const getStatusColor = () => {
    if (!isOnline) return 'from-red-500 to-red-600';
    if (isSyncing) return 'from-blue-500 to-blue-600';
    if (syncError) return 'from-orange-500 to-orange-600';
    return 'from-green-500 to-green-600';
  };

  const getStatusIcon = () => {
    if (!isOnline) return <WifiOff className="h-4 w-4" />;
    if (isSyncing) return <RefreshCw className="h-4 w-4 animate-spin" />;
    if (syncError) return <AlertCircle className="h-4 w-4" />;
    return <CheckCircle className="h-4 w-4" />;
  };

  const getStatusText = () => {
    if (!isOnline) return 'Offline Mode';
    if (isSyncing) return 'Syncing...';
    if (syncError) return 'Sync Error';
    return 'Synced';
  };

  return (
    <div className="fixed top-4 right-4 z-50">
      {/* Compact sync indicator - only shows icon and minimal text */}
      <div className={`bg-gradient-to-r ${getStatusColor()} text-white px-3 py-1.5 rounded-full shadow-md backdrop-blur-sm border border-white/20 transition-all duration-300 hover:px-4 hover:py-2 group`}>
        <div className="flex items-center gap-2">
          {getStatusIcon()}
          
          {/* Only show text on hover or when there's an error */}
          <span className={`text-xs font-medium transition-all duration-200 ${
            syncError ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 w-0 group-hover:w-auto overflow-hidden'
          }`}>
            {getStatusText()}
          </span>

          {/* Show sync button only on hover for online state */}
          {isOnline && !isSyncing && (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleSync}
              className="h-6 px-2 text-white hover:bg-white/20 transition-all duration-200 opacity-0 group-hover:opacity-100 w-0 group-hover:w-auto overflow-hidden"
            >
              <RefreshCw className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>

      {/* Minimal offline notice - only icon with tooltip-style popup */}
      {!isOnline && (
        <div className="absolute top-full right-0 mt-2 bg-blue-500/90 text-white px-2 py-1 rounded text-xs opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap backdrop-blur-sm">
          Work saved locally
        </div>
      )}
    </div>
  );
};

export default OfflineIndicator;