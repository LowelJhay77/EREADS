/**
 * Azure API Usage Tracking API
 * 
 * This module provides functions to fetch Azure Speech Service usage data
 * for cost monitoring and analytics purposes.
 */

import { supabase } from './index';

/**
 * Azure API usage record structure
 */
export interface AzureUsageRecord {
  id: string;
  assessment_id: string | null;
  user_id: string | null;
  audio_duration_seconds: number;
  processing_time_ms: number;
  estimated_cost_usd: number;
  success: boolean;
  error_message: string | null;
  azure_region: string | null;
  pronunciation_score: number | null;
  fluency_score: number | null;
  completeness_score: number | null;
  accuracy_percentage: number | null;
  created_at: string;
}

/**
 * Usage statistics summary
 */
export interface UsageStatistics {
  totalCalls: number;
  successfulCalls: number;
  failedCalls: number;
  totalAudioDuration: number;
  totalCost: number;
  averageProcessingTime: number;
  averagePronunciationScore: number;
  averageAccuracy: number;
}

/**
 * Date range for filtering usage data
 */
export interface DateRange {
  startDate: Date;
  endDate: Date;
}

/**
 * Fetch Azure API usage records
 * 
 * @param {DateRange} dateRange - Optional date range filter
 * @param {number} limit - Maximum number of records to fetch
 * @returns {Promise<AzureUsageRecord[]>} Array of usage records
 */
export async function fetchAzureUsage(
  dateRange?: DateRange,
  limit: number = 100
): Promise<AzureUsageRecord[]> {
  try {
    let query = supabase
      .from('azure_api_usage')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    
    // Apply date range filter if provided
    if (dateRange) {
      query = query
        .gte('created_at', dateRange.startDate.toISOString())
        .lte('created_at', dateRange.endDate.toISOString());
    }
    
    const { data, error } = await query;
    
    if (error) {
      throw new Error(`Failed to fetch Azure usage: ${error.message}`);
    }
    
    return data || [];
  } catch (error) {
    console.error('Error fetching Azure usage:', error);
    throw error;
  }
}

/**
 * Fetch usage statistics summary
 * 
 * @param {DateRange} dateRange - Optional date range filter
 * @returns {Promise<UsageStatistics>} Usage statistics summary
 */
export async function fetchUsageStatistics(
  dateRange?: DateRange
): Promise<UsageStatistics> {
  try {
    const records = await fetchAzureUsage(dateRange, 10000); // Fetch all records for stats
    
    if (records.length === 0) {
      return {
        totalCalls: 0,
        successfulCalls: 0,
        failedCalls: 0,
        totalAudioDuration: 0,
        totalCost: 0,
        averageProcessingTime: 0,
        averagePronunciationScore: 0,
        averageAccuracy: 0
      };
    }
    
    const successfulRecords = records.filter(r => r.success);
    const failedRecords = records.filter(r => !r.success);
    
    const totalAudioDuration = records.reduce((sum, r) => sum + r.audio_duration_seconds, 0);
    const totalCost = records.reduce((sum, r) => sum + r.estimated_cost_usd, 0);
    const averageProcessingTime = records.reduce((sum, r) => sum + r.processing_time_ms, 0) / records.length;
    
    // Calculate average scores (only from successful calls)
    const recordsWithScores = successfulRecords.filter(r => r.pronunciation_score !== null);
    const averagePronunciationScore = recordsWithScores.length > 0
      ? recordsWithScores.reduce((sum, r) => sum + (r.pronunciation_score || 0), 0) / recordsWithScores.length
      : 0;
    
    const recordsWithAccuracy = successfulRecords.filter(r => r.accuracy_percentage !== null);
    const averageAccuracy = recordsWithAccuracy.length > 0
      ? recordsWithAccuracy.reduce((sum, r) => sum + (r.accuracy_percentage || 0), 0) / recordsWithAccuracy.length
      : 0;
    
    return {
      totalCalls: records.length,
      successfulCalls: successfulRecords.length,
      failedCalls: failedRecords.length,
      totalAudioDuration,
      totalCost,
      averageProcessingTime,
      averagePronunciationScore,
      averageAccuracy
    };
  } catch (error) {
    console.error('Error fetching usage statistics:', error);
    throw error;
  }
}

/**
 * Fetch daily usage summary for charting
 * 
 * @param {DateRange} dateRange - Date range for the summary
 * @returns {Promise<Array<{date: string, calls: number, cost: number}>>} Daily usage summary
 */
export async function fetchDailyUsageSummary(
  dateRange: DateRange
): Promise<Array<{ date: string; calls: number; cost: number; duration: number }>> {
  try {
    const records = await fetchAzureUsage(dateRange, 10000);
    
    // Group by date
    const dailyMap = new Map<string, { calls: number; cost: number; duration: number }>();
    
    for (const record of records) {
      const date = new Date(record.created_at).toISOString().split('T')[0];
      
      if (!dailyMap.has(date)) {
        dailyMap.set(date, { calls: 0, cost: 0, duration: 0 });
      }
      
      const daily = dailyMap.get(date)!;
      daily.calls += 1;
      daily.cost += record.estimated_cost_usd;
      daily.duration += record.audio_duration_seconds;
    }
    
    // Convert to array and sort by date
    return Array.from(dailyMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error('Error fetching daily usage summary:', error);
    throw error;
  }
}

/**
 * Check if usage is approaching free tier limit
 * 
 * Azure free tier: 5 hours/month
 * 
 * @returns {Promise<{isApproachingLimit: boolean, percentUsed: number, hoursUsed: number}>}
 */
export async function checkFreeTierUsage(): Promise<{
  isApproachingLimit: boolean;
  percentUsed: number;
  hoursUsed: number;
  hoursRemaining: number;
}> {
  try {
    // Get current month's usage
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    
    const records = await fetchAzureUsage({ startDate: startOfMonth, endDate: endOfMonth }, 10000);
    
    // Calculate total hours used
    const totalSeconds = records.reduce((sum, r) => sum + r.audio_duration_seconds, 0);
    const hoursUsed = totalSeconds / 3600;
    
    // Free tier limit: 5 hours/month
    const FREE_TIER_HOURS = 5;
    const percentUsed = (hoursUsed / FREE_TIER_HOURS) * 100;
    const isApproachingLimit = percentUsed >= 80; // Alert at 80%
    const hoursRemaining = Math.max(0, FREE_TIER_HOURS - hoursUsed);
    
    return {
      isApproachingLimit,
      percentUsed,
      hoursUsed,
      hoursRemaining
    };
  } catch (error) {
    console.error('Error checking free tier usage:', error);
    throw error;
  }
}
