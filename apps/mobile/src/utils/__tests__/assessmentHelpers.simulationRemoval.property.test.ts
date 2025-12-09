import * as assessmentHelpers from '../assessmentHelpers';

// Mock FileSystem
jest.mock('expo-file-system/legacy', () => ({
  readAsStringAsync: jest.fn(),
}));

// Mock supabase client
jest.mock('../../api/supabaseClient', () => ({
  supabase: {
    functions: {
      invoke: jest.fn(),
    },
    from: jest.fn(() => ({
      insert: jest.fn(),
    })),
  },
}));

/**
 * Feature: assemblyai-integration, Property 17: Simulation Code Removal
 * 
 * For any production build, the system SHALL NOT contain simulated result generation code.
 * 
 * Validates: Requirements 10.1, 10.3, 10.5
 */
describe('Property 17: Simulation Code Removal', () => {
  it('should not export simulateRecordingScenario function', () => {
    // Verify that the simulateRecordingScenario function is not exported
    expect((assessmentHelpers as any).simulateRecordingScenario).toBeUndefined();
  });

  it('should not have any simulation-related exports', () => {
    const exportedNames = Object.keys(assessmentHelpers);
    
    // Check that no exported names contain simulation-related keywords
    const simulationKeywords = ['simulate', 'mock', 'fake', 'test', 'scenario'];
    
    exportedNames.forEach(name => {
      const lowerName = name.toLowerCase();
      simulationKeywords.forEach(keyword => {
        expect(lowerName).not.toContain(keyword);
      });
    });
  });

  it('should only export production-ready functions', () => {
    const exportedNames = Object.keys(assessmentHelpers);
    
    // Expected production exports
    const expectedExports = [
      'calculateWordAnalysis',
      'calculateAccuracy',
      'calculateWordsPerMinute',
      'processAudioRecording',
      'validateAssessmentData',
      'AudioProcessingErrorType',
      'AudioProcessingError',
    ];
    
    // All exports should be in the expected list
    exportedNames.forEach(name => {
      expect(expectedExports).toContain(name);
    });
  });
});
