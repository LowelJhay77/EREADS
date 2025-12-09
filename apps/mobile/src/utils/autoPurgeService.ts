import { purgeOldDeletedItems } from '../api/trashService';
import { logActivity } from './loggingHelpers';

/**
 * Automatic Purge Service
 * Handles scheduled purging of old deleted items
 */

export interface PurgeScheduleConfig {
  retentionDays: number;
  intervalHours: number;
  enabled: boolean;
}

const DEFAULT_CONFIG: PurgeScheduleConfig = {
  retentionDays: 30,
  intervalHours: 24, // Run daily
  enabled: true,
};

let purgeInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Start the automatic purge service
 */
export const startAutoPurgeService = (config: Partial<PurgeScheduleConfig> = {}) => {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  
  if (!finalConfig.enabled) {
    return;
  }

  // Clear existing interval if any
  if (purgeInterval) {
    clearInterval(purgeInterval);
  }

  // Set up new interval
  const intervalMs = finalConfig.intervalHours * 60 * 60 * 1000;
  
  purgeInterval = setInterval(async () => {
    try {
      await runAutoPurge(finalConfig.retentionDays);
    } catch (error) {
      console.error('Auto purge failed:', error);
    }
  }, intervalMs);

  console.log(`Auto purge service started: ${finalConfig.retentionDays} day retention, running every ${finalConfig.intervalHours} hours`);
};

/**
 * Stop the automatic purge service
 */
export const stopAutoPurgeService = () => {
  if (purgeInterval) {
    clearInterval(purgeInterval);
    purgeInterval = null;
    console.log('Auto purge service stopped');
  }
};

/**
 * Run a single purge operation
 */
export const runAutoPurge = async (retentionDays: number = 30): Promise<{
  success: boolean;
  totalPurged: number;
  error?: Error;
}> => {
  try {
    const { results, error } = await purgeOldDeletedItems(retentionDays);
    
    if (error) {
      throw error;
    }

    const totalPurged = results.reduce((sum, result) => sum + result.purged_count, 0);
    
    // Log the purge operation
    if (totalPurged > 0) {
      await logActivity(
        'AUTO_PURGE_COMPLETED',
        'system',
        `Auto purge completed: ${totalPurged} items removed`,
        {
          retention_days: retentionDays,
          results: results,
          total_purged: totalPurged,
        }
      );
    }

    return {
      success: true,
      totalPurged,
    };
  } catch (error) {
    await logActivity(
      'AUTO_PURGE_FAILED',
      'system',
      `Auto purge failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      {
        retention_days: retentionDays,
        error: error instanceof Error ? error.message : 'Unknown error',
      }
    );

    return {
      success: false,
      totalPurged: 0,
      error: error as Error,
    };
  }
};

/**
 * Get the current purge service status
 */
export const getPurgeServiceStatus = (): {
  running: boolean;
  config: PurgeScheduleConfig;
} => {
  return {
    running: purgeInterval !== null,
    config: DEFAULT_CONFIG,
  };
};

/**
 * Schedule a one-time purge operation
 */
export const scheduleOneTimePurge = (
  delayHours: number,
  retentionDays: number = 30
): ReturnType<typeof setTimeout> => {
  const delayMs = delayHours * 60 * 60 * 1000;
  
  return setTimeout(async () => {
    try {
      await runAutoPurge(retentionDays);
    } catch (error) {
      console.error('Scheduled purge failed:', error);
    }
  }, delayMs);
};

/**
 * Calculate next purge time based on configuration
 */
export const getNextPurgeTime = (config: PurgeScheduleConfig): Date | null => {
  if (!config.enabled || !purgeInterval) {
    return null;
  }

  const now = new Date();
  const nextRun = new Date(now.getTime() + (config.intervalHours * 60 * 60 * 1000));
  return nextRun;
};

/**
 * Get purge statistics and recommendations
 */
export const getPurgeRecommendations = async (): Promise<{
  recommendedAction: 'none' | 'schedule' | 'immediate';
  reason: string;
  estimatedItems: number;
}> => {
  try {
    // This would typically check the database for old items
    // For now, we'll return a basic recommendation
    return {
      recommendedAction: 'schedule',
      reason: 'Regular maintenance recommended',
      estimatedItems: 0,
    };
  } catch (error) {
    return {
      recommendedAction: 'none',
      reason: 'Unable to assess purge needs',
      estimatedItems: 0,
    };
  }
};