import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

/**
 * Progress callback for large dataset processing
 */
export type ProgressCallback = (processed: number, total: number) => void;

/**
 * Assessment record interface for CSV export
 */
export interface AssessmentRecordForExport {
  id: string;
  student_id: string;
  story_id: string;
  language: string;
  accuracy: number;
  wpm: number;
  word_analysis: {
    correct_words: number;
    incorrect_words: number;
    skipped_words: number;
    total_words: number;
    duration?: number;
  };
  created_at: string;
  is_deleted?: boolean;
  students: {
    first_name: string;
    last_name: string;
    middle_name?: string;
    grade_level: string;
    section?: string;
    age?: number;
    gender?: string;
    sex?: string;
  };
  stories: {
    title: string;
  };
}

/**
 * Escapes a CSV field value by wrapping it in quotes if it contains special characters
 * Properly handles UTF-8 characters and special CSV characters according to RFC 4180
 * @param value - The value to escape
 * @returns Escaped CSV field value
 */
function escapeCSVField(value: string | number | undefined | null): string {
  if (value === undefined || value === null) {
    return '""'; // Return empty quoted string for null/undefined values
  }
  
  const stringValue = String(value).trim();
  
  // Always wrap in quotes if the value contains special characters, is empty, or contains Unicode
  // This ensures proper UTF-8 handling and prevents CSV parsing issues
  const needsQuoting = stringValue.includes(',') || 
                      stringValue.includes('"') || 
                      stringValue.includes('\n') || 
                      stringValue.includes('\r') ||
                      stringValue.includes('\t') ||
                      stringValue.includes(';') || // Some CSV parsers use semicolon
                      stringValue !== stringValue.trim() ||
                      stringValue === '' ||
                      /[^\x00-\x7F]/.test(stringValue); // Contains non-ASCII characters
  
  if (needsQuoting) {
    // Escape internal quotes by doubling them and wrap in quotes (RFC 4180 standard)
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  
  return stringValue;
}

/**
 * Error classification for different types of export failures
 */
export enum ExportErrorType {
  STORAGE_FULL = 'STORAGE_FULL',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',
  INVALID_DATA = 'INVALID_DATA',
  SHARING_UNAVAILABLE = 'SHARING_UNAVAILABLE',
  FILE_SYSTEM_ERROR = 'FILE_SYSTEM_ERROR',
  UNKNOWN = 'UNKNOWN'
}

/**
 * Classifies error types for appropriate handling
 * @param error - The error object or message
 * @returns Error classification and details
 */
export function classifyError(error: Error | string): {
  type: ExportErrorType;
  isRetryable: boolean;
  userMessage: string;
  technicalMessage: string;
} {
  const errorMessage = typeof error === 'string' ? error : (error.message || 'Unknown error');
  const lowerMessage = errorMessage.toLowerCase();
  
  // Storage related errors
  if (errorMessage.includes('ENOSPC') || lowerMessage.includes('no space') || lowerMessage.includes('storage full')) {
    return {
      type: ExportErrorType.STORAGE_FULL,
      isRetryable: false,
      userMessage: 'Not enough storage space available. Please free up some space and try again.',
      technicalMessage: errorMessage,
    };
  }
  
  // Permission errors
  if (errorMessage.includes('EACCES') || lowerMessage.includes('permission') || lowerMessage.includes('access denied')) {
    return {
      type: ExportErrorType.PERMISSION_DENIED,
      isRetryable: true,
      userMessage: 'Permission denied. Please allow file access in your device settings and try again.',
      technicalMessage: errorMessage,
    };
  }
  
  // Network errors
  if (lowerMessage.includes('network') || lowerMessage.includes('connection') || errorMessage.includes('ENETUNREACH')) {
    return {
      type: ExportErrorType.NETWORK_ERROR,
      isRetryable: true,
      userMessage: 'Network error occurred. Please check your connection and try again.',
      technicalMessage: errorMessage,
    };
  }
  
  // Timeout errors
  if (lowerMessage.includes('timeout') || errorMessage.includes('ETIMEDOUT')) {
    return {
      type: ExportErrorType.TIMEOUT,
      isRetryable: true,
      userMessage: 'Export timed out. Please try again with a smaller dataset or check your connection.',
      technicalMessage: errorMessage,
    };
  }
  
  // Data validation errors
  if (lowerMessage.includes('invalid') || lowerMessage.includes('validation') || lowerMessage.includes('corrupt')) {
    return {
      type: ExportErrorType.INVALID_DATA,
      isRetryable: false,
      userMessage: 'Some data is invalid and cannot be exported. Please contact support if this persists.',
      technicalMessage: errorMessage,
    };
  }
  
  // Sharing unavailable
  if (lowerMessage.includes('sharing') || lowerMessage.includes('not available')) {
    return {
      type: ExportErrorType.SHARING_UNAVAILABLE,
      isRetryable: false,
      userMessage: 'File sharing is not available on this device. Please try a different device or contact support.',
      technicalMessage: errorMessage,
    };
  }
  
  // File system errors
  if (errorMessage.includes('ENOENT') || errorMessage.includes('EISDIR') || lowerMessage.includes('file system')) {
    return {
      type: ExportErrorType.FILE_SYSTEM_ERROR,
      isRetryable: true,
      userMessage: 'File system error occurred. Please restart the app and try again.',
      technicalMessage: errorMessage,
    };
  }
  
  // Unknown errors
  return {
    type: ExportErrorType.UNKNOWN,
    isRetryable: true,
    userMessage: `Export failed: ${errorMessage}. Please try again or contact support if this persists.`,
    technicalMessage: errorMessage,
  };
}

/**
 * Sanitizes error messages to provide user-friendly feedback
 * @param error - The error object or message
 * @returns User-friendly error message
 */
function sanitizeErrorMessage(error: Error | string): string {
  const classification = classifyError(error);
  return classification.userMessage;
}

/**
 * Calculates the duration of an assessment in seconds
 * @param wordAnalysis - The word analysis object containing timing information
 * @returns Duration in seconds, or 0 if not available
 */
function calculateDuration(wordAnalysis: any): number {
  // If word_analysis has duration field, use it
  if (wordAnalysis?.duration) {
    return Math.round(wordAnalysis.duration);
  }
  
  // Otherwise, estimate from WPM and word count if available
  // This is a fallback calculation
  return 0;
}

/**
 * Calculates the oral reading level based on accuracy, WPM, and grade level
 * @param accuracy - Reading accuracy percentage
 * @param wpm - Words per minute
 * @param gradeLevel - Student's grade level
 * @returns Oral reading level classification
 */
function calculateOralReadingLevel(accuracy: number, wpm: number, gradeLevel: string): string {
  // Extract numeric grade from grade level string
  const gradeMatch = gradeLevel.match(/\d+/);
  const grade = gradeMatch ? parseInt(gradeMatch[0]) : 1;
  
  // Define grade-appropriate WPM benchmarks
  const wpmBenchmarks: { [key: number]: { independent: number; instructional: number } } = {
    1: { independent: 60, instructional: 40 },
    2: { independent: 90, instructional: 70 },
    3: { independent: 110, instructional: 90 },
    4: { independent: 125, instructional: 105 },
    5: { independent: 135, instructional: 115 },
    6: { independent: 145, instructional: 125 },
  };
  
  const benchmark = wpmBenchmarks[grade] || wpmBenchmarks[6]; // Default to grade 6 for higher grades
  
  // Determine reading level based on accuracy and WPM
  if (accuracy >= 95 && wpm >= benchmark.independent) {
    return 'Independent';
  } else if (accuracy >= 90 && wpm >= benchmark.instructional) {
    return 'Instructional';
  } else if (accuracy >= 85) {
    return 'Instructional (Slow)';
  } else {
    return 'Frustration';
  }
}

/**
 * Generates CSV content from assessment records with proper UTF-8 handling
 * Creates a deep copy of records to ensure source data is never modified
 * @param records - Array of assessment records to export
 * @returns CSV string with headers and data rows, properly encoded for UTF-8
 */
export function generateCSV(records: AssessmentRecordForExport[]): string {
  try {
    // Validate input data before processing
    if (!Array.isArray(records)) {
      throw new Error('Invalid input: records must be an array');
    }

    // Create a deep copy of records to ensure source data is never modified
    const recordsCopy = JSON.parse(JSON.stringify(records));
    
    // Filter to only include active records for CSV generation
    const activeRecords = filterActiveRecordsForExport(recordsCopy);
    
    // Define CSV headers as per requirements: Last Name, Middle Initial, First Name, Grade Level, Sex/Gender, Oral Reading Level
    // Plus additional useful columns for comprehensive export
    const headers = [
      'Last Name',
      'Middle Initial', 
      'First Name',
      'Grade Level',
      'Sex/Gender',
      'Oral Reading Level',
      'Date',
      'Story Title',
      'Accuracy (%)',
      'WPM',
      'Duration (seconds)',
      'Section',
      'Language',
      'Correct Words',
      'Incorrect Words',
      'Skipped Words',
      'Total Words',
    ];
    
    // Process records in chunks to handle large datasets
    const chunkSize = 100;
    const allRows: string[] = [];
    
    for (let i = 0; i < activeRecords.length; i += chunkSize) {
      const chunk = activeRecords.slice(i, i + chunkSize);
      
      // Generate data rows for this chunk
      const chunkRows = chunk.map(record => {
        try {
          // Extract name components with proper validation
          const firstName = record.students.first_name?.trim() || '';
          const lastName = record.students.last_name?.trim() || '';
          
          // Extract middle initial (first letter of middle name if available)
          const middleInitial = record.students.middle_name?.trim().charAt(0).toUpperCase() || '';
          
          const date = new Date(record.created_at).toLocaleDateString();
          const storyTitle = record.stories.title?.trim() || '';
          // Handle numeric values carefully to preserve original data semantics
          const accuracy = (record.accuracy != null) ? Number(record.accuracy).toFixed(2) : '0.00';
          const wpm = (record.wpm != null) ? Number(record.wpm) : 0;
          const duration = calculateDuration(record.word_analysis);
          const gradeLevel = record.students.grade_level || '';
          
          // Map gender/sex field (may be stored as 'gender' or 'sex')
          const gender = record.students.gender || record.students.sex || 'Not Specified';
          
          // Calculate oral reading level based on accuracy and WPM (use original values)
          const accuracyForLevel = (record.accuracy != null) ? record.accuracy : 0;
          const wpmForLevel = (record.wpm != null) ? record.wpm : 0;
          const oralReadingLevel = calculateOralReadingLevel(accuracyForLevel, wpmForLevel, record.students.grade_level);
          
          const section = record.students.section?.trim() || 'N/A';
          const language = record.language || 'English';
          const correctWords = Number(record.word_analysis?.correct_words || 0);
          const incorrectWords = Number(record.word_analysis?.incorrect_words || 0);
          const skippedWords = Number(record.word_analysis?.skipped_words || 0);
          const totalWords = Number(record.word_analysis?.total_words || 0);
          
          return [
            escapeCSVField(lastName),
            escapeCSVField(middleInitial),
            escapeCSVField(firstName),
            escapeCSVField(gradeLevel),
            escapeCSVField(gender),
            escapeCSVField(oralReadingLevel),
            escapeCSVField(date),
            escapeCSVField(storyTitle),
            escapeCSVField(accuracy),
            escapeCSVField(wpm),
            escapeCSVField(duration),
            escapeCSVField(section),
            escapeCSVField(language),
            escapeCSVField(correctWords),
            escapeCSVField(incorrectWords),
            escapeCSVField(skippedWords),
            escapeCSVField(totalWords),
          ].join(',');
        } catch (recordError) {
          console.warn('Error processing record:', record.id, recordError);
          // Return a placeholder row for corrupted records
          return Array(headers.length).fill('ERROR').map(v => escapeCSVField(v)).join(',');
        }
      });
      
      allRows.push(...chunkRows);
    }
    
    // Combine headers and rows
    const csvLines = [
      headers.map(h => escapeCSVField(h)).join(','),
      ...allRows,
    ];
    
    // Join with proper line endings and ensure UTF-8 compatibility
    const csvContent = csvLines.join('\n');
    
    // Add UTF-8 BOM for better compatibility with Excel and other tools
    return '\uFEFF' + csvContent;
    
  } catch (error) {
    console.error('Error generating CSV:', error);
    throw new Error('Failed to generate CSV content');
  }
}

/**
 * Exports assessment records to a CSV file with proper UTF-8 encoding and error handling
 * @param records - Array of assessment records to export
 * @param filename - Optional filename for the CSV file (defaults to assessments_YYYY-MM-DD.csv)
 * @returns Promise that resolves with success status and message
 */
export async function exportToCSV(
  records: AssessmentRecordForExport[],
  filename?: string,
  maxRetries: number = 3
): Promise<{ 
  success: boolean; 
  message: string; 
  fileSize?: number;
  errorType?: ExportErrorType;
  isRetryable?: boolean;
}> {
  try {
    // Comprehensive input validation
    if (!Array.isArray(records)) {
      return {
        success: false,
        message: 'Invalid data provided for export: records must be an array',
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }

    if (records.length === 0) {
      return {
        success: false,
        message: 'No records to export',
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }

    // Validate that records contain required fields
    const invalidRecords = records.filter(record => 
      !record.id || 
      !record.students?.first_name || 
      !record.students?.last_name ||
      !record.stories?.title
    );

    if (invalidRecords.length > 0) {
      return {
        success: false,
        message: `${invalidRecords.length} record(s) are missing required data and cannot be exported`,
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }
    
    // Check if sharing is available on this platform
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      return {
        success: false,
        message: 'File sharing is not available on this device',
        errorType: ExportErrorType.SHARING_UNAVAILABLE,
        isRetryable: false,
      };
    }
    
    // Filter to only include active records
    const activeRecords = filterActiveRecordsForExport(records);
    
    if (activeRecords.length === 0) {
      return {
        success: false,
        message: 'No active records to export',
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }

    // Show progress for large datasets
    if (activeRecords.length > 100) {
      console.log(`Processing ${activeRecords.length} records for export...`);
    }
    
    // Generate CSV content with proper UTF-8 handling
    const csvContent = generateCSV(activeRecords);
    
    // Validate the generated CSV content
    const validation = validateCSVContent(csvContent);
    if (!validation.isValid) {
      return {
        success: false,
        message: `CSV validation failed: ${validation.issues.join(', ')}`,
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }
    
    // Calculate file size for user feedback
    const fileSizeBytes = new Blob([csvContent]).size;
    const fileSizeKB = Math.round(fileSizeBytes / 1024);
    
    // Generate filename with timestamp if not provided
    const defaultFilename = `assessments_${new Date().toISOString().split('T')[0]}.csv`;
    const finalFilename = filename || defaultFilename;
    
    // Validate filename
    const sanitizedFilename = finalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    
    // Create file path in the document directory
    const fileUri = `${FileSystem.documentDirectory}${sanitizedFilename}`;
    
    // Write and share file with retry mechanism
    await retryOperation(async () => {
      // Write CSV content to file with explicit UTF-8 encoding
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      
      // Trigger share dialog with proper MIME type for CSV
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export Assessment Records',
        UTI: 'public.comma-separated-values-text',
      });
    }, maxRetries);
    
    return {
      success: true,
      message: `Successfully exported ${activeRecords.length} record${activeRecords.length === 1 ? '' : 's'} (${fileSizeKB} KB)`,
      fileSize: fileSizeBytes,
    };
    
  } catch (error) {
    console.error('CSV Export Error:', error);
    
    // Use classified error messages
    const classification = classifyError(error instanceof Error ? error : String(error));
    
    return {
      success: false,
      message: classification.userMessage,
      errorType: classification.type,
      isRetryable: classification.isRetryable,
    };
  }
}

/**
 * Filters records to ensure only active (non-deleted) records are included in export
 * @param records - Array of assessment records to filter
 * @returns Filtered array containing only active records
 */
export function filterActiveRecordsForExport(records: AssessmentRecordForExport[]): AssessmentRecordForExport[] {
  if (!Array.isArray(records)) {
    return [];
  }

  return records.filter(record => {
    // Exclude deleted records
    if (record.is_deleted === true) {
      return false;
    }

    // Ensure record has required data for export
    if (!record.id || !record.students?.first_name || !record.students?.last_name) {
      return false;
    }

    return true;
  });
}

/**
 * Retry mechanism for export operations
 * @param operation - The operation to retry
 * @param maxRetries - Maximum number of retry attempts
 * @param delay - Delay between retries in milliseconds
 * @returns Promise that resolves with the operation result
 */
async function retryOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  delay: number = 100
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error as Error;
      const classification = classifyError(error as Error);
      
      // Don't retry if error is not retryable
      if (!classification.isRetryable) {
        throw error;
      }
      
      // Don't retry on last attempt
      if (attempt === maxRetries) {
        throw error;
      }
      
      // Wait before retrying with exponential backoff
      const waitTime = delay * Math.pow(2, attempt - 1);
      console.log(`Export attempt ${attempt} failed, retrying in ${waitTime}ms...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }
  
  throw lastError!;
}

/**
 * Enhanced export function with progress tracking for large datasets
 * @param records - Array of assessment records to export
 * @param options - Export options including filename and progress callback
 * @returns Promise that resolves with success status and detailed information
 */
export async function exportToCSVWithProgress(
  records: AssessmentRecordForExport[],
  options: {
    filename?: string;
    onProgress?: ProgressCallback;
    chunkSize?: number;
    maxRetries?: number;
  } = {}
): Promise<{ 
  success: boolean; 
  message: string; 
  fileSize?: number;
  recordsProcessed?: number;
  processingTime?: number;
  errorType?: ExportErrorType;
  isRetryable?: boolean;
}> {
  const startTime = Date.now();
  const { filename, onProgress, chunkSize = 100, maxRetries = 3 } = options;
  
  try {
    // Validate input
    if (!Array.isArray(records)) {
      return {
        success: false,
        message: 'Invalid data provided for export',
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }
    
    // Filter to only include active records
    const activeRecords = filterActiveRecordsForExport(records);
    
    if (activeRecords.length === 0) {
      return {
        success: false,
        message: 'No active records to export',
        errorType: ExportErrorType.INVALID_DATA,
        isRetryable: false,
      };
    }

    // Warn if some records were filtered out
    if (activeRecords.length < records.length) {
      const filteredCount = records.length - activeRecords.length;
      console.log(`Filtered out ${filteredCount} deleted/invalid records from export`);
    }
    
    // Check if sharing is available
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      return {
        success: false,
        message: 'File sharing is not available on this device',
        errorType: ExportErrorType.SHARING_UNAVAILABLE,
        isRetryable: false,
      };
    }
    
    // Process records with progress tracking
    let processedCount = 0;
    onProgress?.(0, activeRecords.length);
    
    // Generate CSV content
    const csvContent = generateCSV(activeRecords);
    processedCount = activeRecords.length;
    onProgress?.(processedCount, activeRecords.length);
    
    // Calculate file size
    const fileSizeBytes = new Blob([csvContent]).size;
    const fileSizeKB = Math.round(fileSizeBytes / 1024);
    
    // Generate and sanitize filename
    const defaultFilename = `assessments_${new Date().toISOString().split('T')[0]}.csv`;
    const finalFilename = filename || defaultFilename;
    const sanitizedFilename = finalFilename.replace(/[^a-zA-Z0-9._-]/g, '_');
    
    // Write and share file with retry mechanism
    await retryOperation(async () => {
      // Write file
      const fileUri = `${FileSystem.documentDirectory}${sanitizedFilename}`;
      await FileSystem.writeAsStringAsync(fileUri, csvContent, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      
      // Share file
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export Assessment Records',
        UTI: 'public.comma-separated-values-text',
      });
    }, maxRetries);
    
    const processingTime = Date.now() - startTime;
    
    return {
      success: true,
      message: `Successfully exported ${activeRecords.length} record${activeRecords.length === 1 ? '' : 's'} (${fileSizeKB} KB)`,
      fileSize: fileSizeBytes,
      recordsProcessed: processedCount,
      processingTime,
    };
    
  } catch (error) {
    console.error('CSV Export Error:', error);
    
    const classification = classifyError(error instanceof Error ? error : String(error));
    const processingTime = Date.now() - startTime;
    
    return {
      success: false,
      message: classification.userMessage,
      recordsProcessed: 0,
      processingTime,
      errorType: classification.type,
      isRetryable: classification.isRetryable,
    };
  }
}

/**
 * Validates that all required columns are present in the CSV headers
 * @param headers - Array of header strings
 * @returns Validation result indicating if all required columns are present
 */
export function validateRequiredColumns(headers: string[]): {
  isValid: boolean;
  missingColumns: string[];
  requiredColumns: string[];
} {
  const requiredColumns = [
    'Last Name',
    'Middle Initial', 
    'First Name',
    'Grade Level',
    'Sex/Gender',
    'Oral Reading Level'
  ];
  
  const missingColumns = requiredColumns.filter(required => 
    !headers.some(header => header.toLowerCase().includes(required.toLowerCase()))
  );
  
  return {
    isValid: missingColumns.length === 0,
    missingColumns,
    requiredColumns,
  };
}

/**
 * Validates CSV content for UTF-8 compatibility and required columns
 * @param content - CSV content to validate
 * @returns Validation result with any issues found
 */
export function validateCSVContent(content: string): {
  isValid: boolean;
  issues: string[];
  hasUnicodeChars: boolean;
  estimatedSize: number;
  hasRequiredColumns: boolean;
} {
  const issues: string[] = [];
  let hasUnicodeChars = false;
  
  // Check for Unicode characters
  for (let i = 0; i < content.length; i++) {
    const charCode = content.charCodeAt(i);
    if (charCode > 127) {
      hasUnicodeChars = true;
      break;
    }
  }
  
  // Check for potential CSV parsing issues
  const lines = content.split('\n');
  if (lines.length < 2) {
    issues.push('CSV must have at least a header and one data row');
  }
  
  // Check for consistent column counts
  let hasRequiredColumns = false;
  if (lines.length > 1) {
    const headers = lines[0].split(',').map(h => h.replace(/"/g, '').trim());
    const columnValidation = validateRequiredColumns(headers);
    hasRequiredColumns = columnValidation.isValid;
    
    if (!columnValidation.isValid) {
      issues.push(`Missing required columns: ${columnValidation.missingColumns.join(', ')}`);
    }
    
    const headerCols = headers.length;
    for (let i = 1; i < Math.min(lines.length, 10); i++) {
      if (lines[i].trim() && lines[i].split(',').length !== headerCols) {
        issues.push(`Inconsistent column count on line ${i + 1}`);
        break;
      }
    }
  }
  
  // Check for unescaped quotes
  const unescapedQuotePattern = /(?:^|,)"[^"]*"[^",\n]/;
  if (unescapedQuotePattern.test(content)) {
    issues.push('Potentially unescaped quotes detected');
  }
  
  const estimatedSize = new Blob([content]).size;
  
  return {
    isValid: issues.length === 0,
    issues,
    hasUnicodeChars,
    estimatedSize,
    hasRequiredColumns,
  };
}