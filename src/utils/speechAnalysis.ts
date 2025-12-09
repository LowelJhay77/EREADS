import { supabase } from '@/integrations/supabase/client';

export interface WordAnalysis {
  original: string;
  cleaned: string;
  index: number;
  length: number;
  status: 'correct' | 'mispronounced' | 'needs-improvement' | 'unspoken';
}

export interface SpeechAnalysisResult {
  wordAnalysis: WordAnalysis[];
  accuracy: number;
  transcribedText: string;
  apiError?: string;
  isRateLimited?: boolean;
}

export const analyzeSpeech = async (
  audioBlob: Blob, 
  expectedText: string, 
  gradeLevel: string
): Promise<SpeechAnalysisResult> => {
  try {
    console.log('Starting speech analysis with AssemblyAI...');
    console.log('Audio blob size:', audioBlob.size, 'bytes');
    console.log('Audio blob type:', audioBlob.type);
    console.log('Expected text:', expectedText);
    console.log('Grade level:', gradeLevel);

    // Validate audio blob
    if (!audioBlob || audioBlob.size === 0) {
      throw new Error('Invalid or empty audio blob');
    }

    // Convert audio blob to base64
    const audioBase64 = await blobToBase64(audioBlob);
    
    if (!audioBase64) {
      throw new Error('Failed to convert audio to base64');
    }

    console.log('Audio converted to base64, length:', audioBase64.length);

    // Call the Supabase edge function with AssemblyAI
    const result = await callSpeechAnalysisAPI(audioBase64, expectedText, gradeLevel);
    
    // Improve analysis based on actual speech detection
    const improvedResult = improveSpeechAnalysis(result, expectedText);
    
    if (!improvedResult.wordAnalysis || improvedResult.wordAnalysis.length === 0) {
      console.log('API analysis failed, using fallback analysis');
      return performFallbackAnalysis(expectedText, result.apiError);
    }

    console.log('Analysis completed successfully:', {
      accuracy: improvedResult.accuracy,
      wordCount: improvedResult.wordAnalysis.length,
      transcribedText: improvedResult.transcribedText
    });

    return improvedResult;
  } catch (error) {
    console.error('Speech analysis error:', error);
    
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Error details:', errorMessage);
    
    console.log('Using fallback analysis due to error');
    return performFallbackAnalysis(expectedText, errorMessage);
  }
};

const improveSpeechAnalysis = (result: SpeechAnalysisResult, expectedText: string): SpeechAnalysisResult => {
  const transcribedText = result.transcribedText?.trim() || '';
  
  // If no speech was detected, mark all words as unspoken
  if (!transcribedText || transcribedText.length === 0) {
    console.log('No speech detected, marking all words as unspoken');
    const words = expectedText.split(/\s+/);
    
    const wordAnalysis: WordAnalysis[] = words.map((word, index) => ({
      original: word,
      cleaned: word.toLowerCase().replace(/[.,!?]/g, ''),
      index,
      length: word.length,
      status: 'unspoken' as const
    }));

    return {
      wordAnalysis,
      accuracy: 0,
      transcribedText: '',
      apiError: result.apiError,
      isRateLimited: result.isRateLimited
    };
  }

  // If speech was detected but analysis is poor, re-analyze with better logic
  const transcribedWords = transcribedText.toLowerCase().split(/\s+/).filter(word => word.length > 0);
  const expectedWords = expectedText.split(/\s+/);
  
  console.log('Improving analysis - Transcribed words:', transcribedWords);
  console.log('Expected words:', expectedWords);
  
  // If very few words were transcribed, be more conservative
  if (transcribedWords.length < expectedWords.length * 0.3) {
    console.log('Very few words detected, being conservative with analysis');
    return performConservativeAnalysis(expectedWords, transcribedWords, transcribedText);
  }

  return result;
};

const performConservativeAnalysis = (
  expectedWords: string[], 
  transcribedWords: string[], 
  transcribedText: string
): SpeechAnalysisResult => {
  const wordAnalysis: WordAnalysis[] = expectedWords.map((word, index) => {
    const cleanExpected = word.toLowerCase().replace(/[.,!?]/g, '');
    let status: WordAnalysis['status'] = 'unspoken';
    
    // Only mark as correct if we have high confidence the word was spoken
    const exactMatch = transcribedWords.some(tw => tw === cleanExpected);
    const partialMatch = transcribedWords.some(tw => 
      tw.includes(cleanExpected) || cleanExpected.includes(tw)
    );
    
    if (exactMatch) {
      status = 'correct';
    } else if (partialMatch && cleanExpected.length > 2) {
      // Only consider partial matches for words longer than 2 characters
      status = 'needs-improvement';
    }
    // Otherwise remains 'unspoken'

    return {
      original: word,
      cleaned: cleanExpected,
      index,
      length: cleanExpected.length,
      status
    };
  });

  // Calculate accuracy based only on words that were actually attempted
  const spokenWords = wordAnalysis.filter(w => w.status !== 'unspoken');
  const correctWords = wordAnalysis.filter(w => w.status === 'correct').length;
  const needsImprovementWords = wordAnalysis.filter(w => w.status === 'needs-improvement').length;
  
  let accuracy = 0;
  if (spokenWords.length > 0) {
    accuracy = ((correctWords * 1.0) + (needsImprovementWords * 0.7)) / spokenWords.length * 100;
  }

  return {
    wordAnalysis,
    accuracy: Math.round(Math.max(accuracy, 0)),
    transcribedText
  };
};

const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = () => {
      try {
        const result = reader.result as string;
        // Remove data URL prefix to get just the base64 string
        const base64 = result.split(',')[1];
        if (!base64) {
          reject(new Error('Failed to extract base64 from result'));
          return;
        }
        console.log('Base64 conversion successful');
        resolve(base64);
      } catch (error) {
        console.error('Error processing base64 result:', error);
        reject(error);
      }
    };
    
    reader.onerror = () => {
      const error = new Error('Failed to read audio file');
      console.error('FileReader error:', error);
      reject(error);
    };
    
    reader.readAsDataURL(blob);
  });
};

const callSpeechAnalysisAPI = async (
  audioBase64: string, 
  expectedText: string, 
  gradeLevel: string,
  retryCount = 0
): Promise<SpeechAnalysisResult> => {
  const maxRetries = 2;
  
  try {
    console.log(`Making API call to analyze-speech (attempt ${retryCount + 1})`);

    // Use Supabase functions.invoke so auth is handled and we avoid 401s
    const { data, error } = await supabase.functions.invoke('analyze-speech', {
      body: {
        audio: audioBase64,
        expectedText,
        gradeLevel,
      },
    });

    if (error) {
      console.error('Edge function error:', error);
      if (retryCount < maxRetries) {
        console.log(`API call failed, retrying... (${retryCount + 1}/${maxRetries})`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return callSpeechAnalysisAPI(audioBase64, expectedText, gradeLevel, retryCount + 1);
      }
      throw new Error(error.message || 'Edge function error');
    }

    const result = data as any;
    console.log('API response received:', result);

    if (result?.error) {
      throw new Error(result.error);
    }

    return {
      wordAnalysis: result.wordAnalysis || [],
      accuracy: result.accuracy || 0,
      transcribedText: result.transcribedText || '',
      isRateLimited: false,
    };
  } catch (error) {
    console.error('API call error:', error);

    if (retryCount < maxRetries) {
      console.log(`API call failed, retrying... (${retryCount + 1}/${maxRetries})`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return callSpeechAnalysisAPI(audioBase64, expectedText, gradeLevel, retryCount + 1);
    }
    throw error;
  }
};

const performFallbackAnalysis = (
  expectedText: string, 
  apiError?: string
): SpeechAnalysisResult => {
  console.log('Performing fallback analysis');
  const words = expectedText.split(/\s+/);
  
  const wordAnalysis: WordAnalysis[] = words.map((word, index) => ({
    original: word,
    cleaned: word.toLowerCase().replace(/[.,!?]/g, ''),
    index,
    length: word.length,
    status: 'unspoken' as const
  }));

  let transcribedText = 'Audio analysis unavailable - please try again';
  
  if (apiError) {
    transcribedText = `Speech analysis failed: ${apiError}. Please try again.`;
  }

  return {
    wordAnalysis,
    accuracy: 0,
    transcribedText,
    apiError,
    isRateLimited: false
  };
};

export const calculateReadingMetrics = (
  wordAnalysis: WordAnalysis[],
  duration: number,
  gradeLevel: string
) => {
  const totalWords = wordAnalysis.length;
  const correctWords = wordAnalysis.filter(w => w.status === 'correct').length;
  const needsImprovementWords = wordAnalysis.filter(w => w.status === 'needs-improvement').length;
  const mispronounced = wordAnalysis.filter(w => w.status === 'mispronounced').length;
  const unspoken = wordAnalysis.filter(w => w.status === 'unspoken').length;
  
  // Only calculate accuracy based on words that were actually attempted (not unspoken)
  const attemptedWords = totalWords - unspoken;
  
  let accuracy = 0;
  let fluencyScore = 0;
  let pronunciationScore = 0;
  
  if (attemptedWords > 0) {
    // Enhanced scoring system
    const baseScore = (
      (correctWords * 1.0) + 
      (needsImprovementWords * 0.7) + 
      (mispronounced * 0.3)
    ) / attemptedWords;
    
    accuracy = baseScore * 100;
    
    // Calculate pronunciation score (based on correctly pronounced words)
    pronunciationScore = (correctWords / attemptedWords) * 100;
    
    // Calculate fluency score (based on reading continuity)
    const continuityFactor = Math.max(0, 1 - (unspoken / totalWords));
    fluencyScore = accuracy * continuityFactor;
  } else {
    // If no words were attempted, check if we have any analysis data
    if (correctWords > 0 || needsImprovementWords > 0 || mispronounced > 0) {
      const totalAttempted = correctWords + needsImprovementWords + mispronounced;
      accuracy = ((correctWords * 1.0) + (needsImprovementWords * 0.7) + (mispronounced * 0.3)) / totalAttempted * 100;
      pronunciationScore = (correctWords / totalAttempted) * 100;
      fluencyScore = accuracy * 0.8; // Reduce fluency if continuity is poor
    }
  }
  
  // Calculate words per minute with realistic limits
  // Use attempted words for WPM calculation (words that were actually spoken)
  const spokenWords = Math.max(attemptedWords, correctWords + needsImprovementWords + mispronounced);
  let wordsPerMinute = 0;
  
  if (duration > 0 && spokenWords > 0) {
    const rawWPM = (spokenWords / duration) * 60;
    // Cap WPM at realistic human reading speeds (max 400 WPM for very fast readers)
    wordsPerMinute = Math.min(Math.round(rawWPM), 400);
  }
  
  // Enhanced speed assessment based on grade level expectations
  if (attemptedWords > 0) {
    const expectedWPM = { '1': 30, '2': 40, '3': 50, '4': 60, '5': 70, '6': 80 };
    const expectedSpeed = expectedWPM[gradeLevel as keyof typeof expectedWPM] || 50;
    
    // More nuanced speed adjustments
    const speedRatio = wordsPerMinute / expectedSpeed;
    
    if (speedRatio >= 0.8 && speedRatio <= 1.3) {
      // Optimal speed range
      accuracy *= 1.05;
    } else if (speedRatio < 0.6) {
      // Too slow - impacts comprehension
      accuracy *= 0.85;
    } else if (speedRatio > 1.8) {
      // Too fast - may sacrifice accuracy
      accuracy *= 0.9;
    }
  }
  
  return {
    accuracy: Math.round(Math.max(Math.min(accuracy, 100), 0)),
    wordsPerMinute: Math.round(wordsPerMinute),
    fluencyScore: Math.round(Math.max(Math.min(fluencyScore, 100), 0)),
    pronunciationScore: Math.round(Math.max(Math.min(pronunciationScore, 100), 0)),
    totalWords,
    correctWords,
    needsImprovementWords,
    mispronounced,
    unspoken,
    attemptedWords,
    continuityRate: totalWords > 0 ? Math.round(((totalWords - unspoken) / totalWords) * 100) : 0
  };
};
