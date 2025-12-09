/**
 * Request coordination utility for managing concurrent requests
 * Implements request queuing, batching, and deduplication to prevent resource exhaustion
 */

/**
 * Request queue entry
 */
interface QueuedRequest<T> {
  id: string;
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
  timestamp: number;
}

/**
 * Request coordinator configuration
 */
export interface RequestCoordinatorConfig {
  maxConcurrent: number;
  batchDelay: number;
  enableDeduplication: boolean;
}

/**
 * Default configuration
 */
const DEFAULT_CONFIG: RequestCoordinatorConfig = {
  maxConcurrent: 3, // Maximum concurrent requests
  batchDelay: 50, // Delay before processing batch (ms)
  enableDeduplication: true,
};

/**
 * Request coordinator class
 * Manages concurrent requests to prevent resource exhaustion
 */
class RequestCoordinator {
  private config: RequestCoordinatorConfig;
  private queue: QueuedRequest<any>[] = [];
  private activeRequests: Set<string> = new Set();
  private pendingRequests: Map<string, Promise<any>> = new Map();
  private batchTimeout: ReturnType<typeof setTimeout> | null = null;
  private processing: boolean = false;

  constructor(config: Partial<RequestCoordinatorConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Queue a request for execution
   * Returns a promise that resolves when the request completes
   */
  async queueRequest<T>(
    requestId: string,
    execute: () => Promise<T>
  ): Promise<T> {
    // Check for duplicate requests if deduplication is enabled
    if (this.config.enableDeduplication && this.pendingRequests.has(requestId)) {
      return this.pendingRequests.get(requestId) as Promise<T>;
    }

    // Create promise for this request
    const promise = new Promise<T>((resolve, reject) => {
      const queuedRequest: QueuedRequest<T> = {
        id: requestId,
        execute,
        resolve,
        reject,
        timestamp: Date.now(),
      };

      this.queue.push(queuedRequest);
    });

    // Store pending request for deduplication
    if (this.config.enableDeduplication) {
      this.pendingRequests.set(requestId, promise);
      
      // Clean up after completion
      promise.finally(() => {
        this.pendingRequests.delete(requestId);
      });
    }

    // Schedule batch processing
    this.scheduleBatchProcessing();

    return promise;
  }

  /**
   * Schedule batch processing with delay
   */
  private scheduleBatchProcessing(): void {
    if (this.batchTimeout) {
      return; // Already scheduled
    }

    this.batchTimeout = setTimeout(() => {
      this.batchTimeout = null;
      this.processBatch();
    }, this.config.batchDelay);
  }

  /**
   * Process queued requests in batches
   */
  private async processBatch(): Promise<void> {
    if (this.processing) {
      return; // Already processing
    }

    this.processing = true;

    try {
      while (this.queue.length > 0) {
        // Process up to maxConcurrent requests
        const batch: QueuedRequest<any>[] = [];
        
        while (
          batch.length < this.config.maxConcurrent &&
          this.queue.length > 0
        ) {
          const request = this.queue.shift();
          if (request) {
            batch.push(request);
          }
        }

        // Execute batch concurrently
        await Promise.all(
          batch.map(request => this.executeRequest(request))
        );
      }
    } finally {
      this.processing = false;
    }
  }

  /**
   * Execute a single request
   */
  private async executeRequest<T>(request: QueuedRequest<T>): Promise<void> {
    this.activeRequests.add(request.id);

    try {
      const result = await request.execute();
      request.resolve(result);
    } catch (error) {
      request.reject(error as Error);
    } finally {
      this.activeRequests.delete(request.id);
    }
  }

  /**
   * Get current queue size
   */
  getQueueSize(): number {
    return this.queue.length;
  }

  /**
   * Get number of active requests
   */
  getActiveCount(): number {
    return this.activeRequests.size;
  }

  /**
   * Check if a request is pending
   */
  isPending(requestId: string): boolean {
    return this.pendingRequests.has(requestId);
  }

  /**
   * Clear all queued requests
   */
  clearQueue(): void {
    // Reject all queued requests
    this.queue.forEach(request => {
      request.reject(new Error('Request queue cleared'));
    });

    this.queue = [];
    this.pendingRequests.clear();

    if (this.batchTimeout) {
      clearTimeout(this.batchTimeout);
      this.batchTimeout = null;
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<RequestCoordinatorConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): RequestCoordinatorConfig {
    return { ...this.config };
  }
}

// Export singleton instance
export const requestCoordinator = new RequestCoordinator();

// Export class for testing
export { RequestCoordinator };
