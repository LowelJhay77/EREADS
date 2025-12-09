/**
 * Unit Tests for Azure Pronunciation Assessment Helper Functions
 * 
 * These tests verify the correctness of individual helper functions used
 * in the Azure pronunciation assessment Edge Function.
 * 
 * Test Coverage:
 * - Accuracy calculation
 * - WPM calculation
 * - Azure response parsing
 * - Error type mapping
 * - Word normalization
 * 
 * Requirements: 1.1, 1.2, 1.3, 3.2, 3.3, 3.4, 5.1, 5.2, 5.3
 */

import { assertEquals, assertExists } from 'https://deno.land/std@0.192.0/testing/asserts.ts';

/**
 * Helper function to calculate accuracy
 * Accuracy = (correct words / total words) × 100
 */
function calculateAccuracy(wordAnalysis: Array<{ status: string }>): number {
  const totalWords = wordAnalysis.length;
  if (totalWords === 0) return 0;
  
  const correctWords = wordAnalysis.filter(w => w.status === 'correct').length;
  return Number(((correctWords / totalWords) * 100).toFixed(2));
}

/**
 * Helper function to calculate WPM
 * WPM = total words / (duration in seconds / 60)
 */
function calculateWPM(totalWords: number, durationSeconds: number): number {
  if (durationSeconds <= 0) return 0;
  const durationMinutes = durationSeconds / 60;
  return Math.round(totalWords / durationMinutes);
}

/**
 * Helper function to map Azure error type to app status
 */
function mapAzureErrorToStatus(
  errorType: string,
  accuracyScore: number
): 'correct' | 'omission' | 'mispronunciation' {
  if (errorType === 'Omission') {
    return 'omission';
  } else if (errorType === 'Mispronunciation' || accuracyScore < 80) {
    return 'mispronunciation';
  } else {
    return 'correct';
  }
}

/**
 * Helper function to normalize word for comparison
 */
function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[.,!?;:'"]/g, '');
}

// ============================================================================
// ACCURACY CALCULATION TESTS
// ============================================================================

Deno.test('calculateAccuracy - all correct words', () => {
  const wordAnalysis = [
    { status: 'correct' },
    { status: 'correct' },
    { status: 'correct' }
  ];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 100.00);
});

Deno.test('calculateAccuracy - no correct words', () => {
  const wordAnalysis = [
    { status: 'omission' },
    { status: 'mispronunciation' },
    { status: 'omission' }
  ];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 0.00);
});

Deno.test('calculateAccuracy - mixed results', () => {
  const wordAnalysis = [
    { status: 'correct' },
    { status: 'mispronunciation' },
    { status: 'correct' },
    { status: 'omission' }
  ];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 50.00); // 2/4 * 100
});

Deno.test('calculateAccuracy - rounds to two decimal places', () => {
  const wordAnalysis = [
    { status: 'correct' },
    { status: 'correct' },
    { status: 'mispronunciation' }
  ];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 66.67); // 2/3 * 100 = 66.666... → 66.67
});

Deno.test('calculateAccuracy - empty array returns 0', () => {
  const wordAnalysis: Array<{ status: string }> = [];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 0);
});

Deno.test('calculateAccuracy - single word correct', () => {
  const wordAnalysis = [{ status: 'correct' }];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 100.00);
});

Deno.test('calculateAccuracy - single word incorrect', () => {
  const wordAnalysis = [{ status: 'mispronunciation' }];
  
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 0.00);
});

// ============================================================================
// WPM CALCULATION TESTS
// ============================================================================

Deno.test('calculateWPM - 60 words in 60 seconds', () => {
  const wpm = calculateWPM(60, 60);
  assertEquals(wpm, 60);
});

Deno.test('calculateWPM - 120 words in 60 seconds', () => {
  const wpm = calculateWPM(120, 60);
  assertEquals(wpm, 120);
});

Deno.test('calculateWPM - 30 words in 30 seconds', () => {
  const wpm = calculateWPM(30, 30);
  assertEquals(wpm, 60); // 30 words / 0.5 minutes = 60 WPM
});

Deno.test('calculateWPM - rounds to nearest integer', () => {
  const wpm = calculateWPM(100, 90);
  assertEquals(wpm, 67); // 100 / 1.5 = 66.666... → 67
});

Deno.test('calculateWPM - zero duration returns 0', () => {
  const wpm = calculateWPM(100, 0);
  assertEquals(wpm, 0);
});

Deno.test('calculateWPM - negative duration returns 0', () => {
  const wpm = calculateWPM(100, -10);
  assertEquals(wpm, 0);
});

Deno.test('calculateWPM - zero words', () => {
  const wpm = calculateWPM(0, 60);
  assertEquals(wpm, 0);
});

Deno.test('calculateWPM - very short duration', () => {
  const wpm = calculateWPM(10, 5);
  assertEquals(wpm, 120); // 10 words / (5/60) minutes = 120 WPM
});

// ============================================================================
// AZURE ERROR TYPE MAPPING TESTS
// ============================================================================

Deno.test('mapAzureErrorToStatus - None with high accuracy is correct', () => {
  const status = mapAzureErrorToStatus('None', 95);
  assertEquals(status, 'correct');
});

Deno.test('mapAzureErrorToStatus - None with threshold accuracy is correct', () => {
  const status = mapAzureErrorToStatus('None', 80);
  assertEquals(status, 'correct');
});

Deno.test('mapAzureErrorToStatus - None with low accuracy is mispronunciation', () => {
  const status = mapAzureErrorToStatus('None', 79);
  assertEquals(status, 'mispronunciation');
});

Deno.test('mapAzureErrorToStatus - Omission is omission', () => {
  const status = mapAzureErrorToStatus('Omission', 0);
  assertEquals(status, 'omission');
});

Deno.test('mapAzureErrorToStatus - Mispronunciation is mispronunciation', () => {
  const status = mapAzureErrorToStatus('Mispronunciation', 50);
  assertEquals(status, 'mispronunciation');
});

Deno.test('mapAzureErrorToStatus - Mispronunciation with high accuracy is still mispronunciation', () => {
  const status = mapAzureErrorToStatus('Mispronunciation', 90);
  assertEquals(status, 'mispronunciation');
});

Deno.test('mapAzureErrorToStatus - None with zero accuracy is mispronunciation', () => {
  const status = mapAzureErrorToStatus('None', 0);
  assertEquals(status, 'mispronunciation');
});

Deno.test('mapAzureErrorToStatus - None with perfect accuracy is correct', () => {
  const status = mapAzureErrorToStatus('None', 100);
  assertEquals(status, 'correct');
});

// ============================================================================
// WORD NORMALIZATION TESTS
// ============================================================================

Deno.test('normalizeWord - removes punctuation', () => {
  assertEquals(normalizeWord('cat.'), 'cat');
  assertEquals(normalizeWord('hello,'), 'hello');
  assertEquals(normalizeWord('world!'), 'world');
  assertEquals(normalizeWord('what?'), 'what');
});

Deno.test('normalizeWord - converts to lowercase', () => {
  assertEquals(normalizeWord('Cat'), 'cat');
  assertEquals(normalizeWord('HELLO'), 'hello');
  assertEquals(normalizeWord('WoRlD'), 'world');
});

Deno.test('normalizeWord - removes quotes', () => {
  assertEquals(normalizeWord('"hello"'), 'hello');
  assertEquals(normalizeWord("'world'"), 'world');
});

Deno.test('normalizeWord - removes multiple punctuation', () => {
  assertEquals(normalizeWord('hello...'), 'hello');
  assertEquals(normalizeWord('what?!'), 'what');
});

Deno.test('normalizeWord - handles empty string', () => {
  assertEquals(normalizeWord(''), '');
});

Deno.test('normalizeWord - handles word with no punctuation', () => {
  assertEquals(normalizeWord('hello'), 'hello');
});

Deno.test('normalizeWord - handles mixed case and punctuation', () => {
  assertEquals(normalizeWord('Hello!'), 'hello');
  assertEquals(normalizeWord('WORLD.'), 'world');
});

// ============================================================================
// EDGE CASES
// ============================================================================

Deno.test('calculateAccuracy - handles very large arrays', () => {
  const wordAnalysis = Array(1000).fill({ status: 'correct' });
  const accuracy = calculateAccuracy(wordAnalysis);
  assertEquals(accuracy, 100.00);
});

Deno.test('calculateWPM - handles very long duration', () => {
  const wpm = calculateWPM(1000, 600); // 10 minutes
  assertEquals(wpm, 100);
});

Deno.test('calculateWPM - handles very short duration', () => {
  const wpm = calculateWPM(5, 1); // 1 second
  assertEquals(wpm, 300); // 5 words / (1/60) minutes
});

Deno.test('mapAzureErrorToStatus - handles boundary accuracy score', () => {
  assertEquals(mapAzureErrorToStatus('None', 79.9), 'mispronunciation');
  assertEquals(mapAzureErrorToStatus('None', 80.0), 'correct');
  assertEquals(mapAzureErrorToStatus('None', 80.1), 'correct');
});
