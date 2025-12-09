/**
 * Network Connectivity Manager
 * 
 * Manages network connectivity monitoring, automatic retries on connectivity restoration,
 * and integration with session management for robust network error handling.
 * 
 * **Validates: Requirements 5.2, 5.3**
 */

import { retryWithBackoff, isNetworkError } from './retryHelper';
import { sessionManager } from './sessionManager';

export interface PendingOperation {
  id: string;
  operation: () => Promise<any>;
  resolve: (value: any) => void;
  reject: (error: any) => void;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
}

export interface NetworkConnectivityConfig {
  maxPendingOperations: number;
  operationTimeoutMs: number;
  maxRetryCount: number;
  retryDelayMs: number;
}

const DEFAULT_CONFIG: NetworkConnectivityConfig = {
  maxPendingOperations: 50,
  operationTimeoutMs: 30000, // 30 seconds
  maxRetryCount: 3,
  retryDelayMs: 2000, // 2 seconds
};

class NetworkConnectivityManager {
  private pendingOperations: Map<string, PendingOperation> = new Map();
  private isOnline: boolean = true;
  private config: NetworkConnectivityConfig;
  private operationIdCounter: number = 0;

  constructor(config: Partial<NetworkConnectivityConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Set network connectivity status
   * **Validates: Requirements 5.2**
   */
  setNetworkStatus(isOnline: boolean): void {
    const wasOffline = !this.isOnline;
    this.isOnline = isOnline;

    if (wasOffline && isOnline) {
      const pendingCount = this.pendingOperations.size;
      console.log(`[NetworkConnectivityManager] Network connectivity restored, retrying ${pendingCount} pending operations`);
      this.retryPendingOperations();
    } else if (!isOnline) {
      console.log('[NetworkConnectivityManager] Network connectivity lost');
    }
  }

  /**
   * Execute an operation with network-aware retry logic
   * **Validates: Requirements 5.2, 5.3**
   */
  async executeWithNetworkRetry<T>(
    operation: () => Promise<T>,
    options: {
      maxRetries?: number;
      retryOnNetworkRestore?: boolean;
      timeoutMs?: number;
    } = {}
  ): Promise<T> {
    const {
      maxRetries = this.config.maxRetryCount,
      retryOnNetworkRestore = true,
      timeoutMs = this.config.operationTimeoutMs,
    } = options;

    try {
      // If we're online, try the operation with standard retry logic
      if (this.isOnline) {
        return await retryWithBackoff(operation, {
          maxAttempts: maxRetries,
          initialDelay: this.config.retryDelayMs,
        });
      } else if (retryOnNetworkRestore) {
        // If we're offline and should retry on network restore, queue the operation
        return await this.queueOperationForRetry(operation, maxRetries, timeoutMs);
      } else {
        // If we're offline and shouldn't queue, throw network error
        throw new Error('Network is offline and operation cannot be queued');
      }
    } catch (error) {
      // If it's a network error and we should retry on network restore, queue it
      if (isNetworkError(error) && retryOnNetworkRestore && !this.isOnline) {
        return await this.queueOperationForRetry(operation, maxRetries, timeoutMs);
      }
      throw error;
    }
  }

  /**
   * Queue an operation to be retried when network connectivity is restored
   * **Validates: Requirements 5.2, 5.3**
   */
  private async queueOperationForRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number,
    timeoutMs: number
  ): Promise<T> {
    // Check if we've reached the maximum number of pending operations
    if (this.pendingOperations.size >= this.config.maxPendingOperations) {
      throw new Error('Maximum number of pending operations reached');
    }

    const operationId = `op_${++this.operationIdCounter}_${Date.now()}`;
    
    return new Promise<T>((resolve, reject) => {
      const pendingOperation: PendingOperation = {
        id: operationId,
        operation,
        resolve,
        reject,
        timestamp: Date.now(),
        retryCount: 0,
        maxRetries,
      };

      this.pendingOperations.set(operationId, pendingOperation);
      
      console.log(`[NetworkConnectivityManager] Queued operation ${operationId} for retry on connectivity restore`);

      // Set timeout for the operation
      const timeoutId = setTimeout(() => {
        const op = this.pendingOperations.get(operationId);
        if (op) {
          this.pendingOperations.delete(operationId);
          op.reject(new Error('Operation timed out waiting for network connectivity'));
        }
      }, timeoutMs);
    });
  }

  /**
   * Retry all pending operations when connectivity is restored
   * **Validates: Requirements 5.3**
   */
  private async retryPendingOperations(): Promise<void> {
    const operations = Array.from(this.pendingOperations.values());
    
    if (operations.length === 0) {
      return;
    }

    console.log(`[NetworkConnectivityManager] Retrying ${operations.length} pending operations`);

    // Process operations in parallel but with some delay between batches
    const batchSize = 5;
    for (let i = 0; i < operations.length; i += batchSize) {
      const batch = operations.slice(i, i + batchSize);
      
      // Process batch in parallel
      await Promise.allSettled(
        batch.map(op => this.retryOperation(op))
      );

      // Small delay between batches to avoid overwhelming the network
      if (i + batchSize < operations.length) {
        await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
      }
    }
  }

  /**
   * Retry a single pending operation
   */
  private async retryOperation(pendingOp: PendingOperation): Promise<void> {
    try {
      pendingOp.retryCount++;
      
      console.log(`[NetworkConnectivityManager] Retrying operation ${pendingOp.id} (attempt ${pendingOp.retryCount}/${pendingOp.maxRetries})`);
      
      const result = await pendingOp.operation();
      
      // Operation succeeded, remove from pending and resolve
      this.pendingOperations.delete(pendingOp.id);
      pendingOp.resolve(result);
      
      console.log(`[NetworkConnectivityManager] Operation ${pendingOp.id} succeeded on retry`);
    } catch (error) {
      console.error(`[NetworkConnectivityManager] Operation ${pendingOp.id} failed on retry:`, error);
      
      // Check if we should retry again
      if (pendingOp.retryCount < pendingOp.maxRetries && isNetworkError(error)) {
        // Keep the operation in the queue for another retry
        console.log(`[NetworkConnectivityManager] Will retry operation ${pendingOp.id} again`);
        return;
      }
      
      // Max retries reached or non-network error, reject and remove
      this.pendingOperations.delete(pendingOp.id);
      pendingOp.reject(error);
    }
  }

  /**
   * Clear all pending operations (e.g., on logout)
   */
  clearPendingOperations(): void {
    console.log(`[NetworkConnectivityManager] Clearing ${this.pendingOperations.size} pending operations`);
    
    for (const operation of this.pendingOperations.values()) {
      operation.reject(new Error('Operation cancelled due to session change'));
    }
    
    this.pendingOperations.clear();
  }

  /**
   * Get current status
   */
  getStatus(): {
    isOnline: boolean;
    pendingOperationsCount: number;
    pendingOperations: string[];
  } {
    return {
      isOnline: this.isOnline,
      pendingOperationsCount: this.pendingOperations.size,
      pendingOperations: Array.from(this.pendingOperations.keys()),
    };
  }

  /**
   * Get detailed network status for user feedback
   * **Validates: Requirements 5.2, 5.3**
   */
  getDetailedStatus(): {
    isOnline: boolean;
    pendingOperationsCount: number;
    oldestPendingOperation: number | null;
    hasTimedOutOperations: boolean;
    userMessage: string;
  } {
    const now = Date.now();
    const operations = Array.from(this.pendingOperations.values());
    const oldestOperation = operations.length > 0 
      ? Math.min(...operations.map(op => op.timestamp))
      : null;
    
    const hasTimedOutOperations = operations.some(
      op => now - op.timestamp > this.config.operationTimeoutMs
    );

    let userMessage = '';
    if (!this.isOnline && operations.length > 0) {
      userMessage = `${operations.length} operation${operations.length > 1 ? 's' : ''} waiting for connection`;
    } else if (!this.isOnline) {
      userMessage = 'No internet connection';
    } else if (operations.length > 0) {
      userMessage = `Retrying ${operations.length} operation${operations.length > 1 ? 's' : ''}`;
    } else {
      userMessage = 'Connected';
    }

    return {
      isOnline: this.isOnline,
      pendingOperationsCount: operations.length,
      oldestPendingOperation: oldestOperation,
      hasTimedOutOperations,
      userMessage,
    };
  }

  /**
   * Execute session refresh with network awareness
   * **Validates: Requirements 5.2, 5.3**
   */
  async refreshSessionWithNetworkRetry(): Promise<any> {
    return this.executeWithNetworkRetry(
      () => sessionManager.refreshSession(),
      {
        maxRetries: 3,
        retryOnNetworkRestore: true,
        timeoutMs: 60000, // 1 minute timeout for session refresh
      }
    );
  }
}

// Export singleton instance
export const networkConnectivityManager = new NetworkConnectivityManager();