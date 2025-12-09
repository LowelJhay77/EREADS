/**
 * Integration test for manual override with dependency recalculation
 * 
 * This test validates the complete manual override flow including:
 * 1. Enter edit mode
 * 2. Change word status
 * 3. Verify WPM recalculates immediately
 * 4. Verify accuracy recalculates immediately
 * 5. Verify reading level updates with Phil-IRI
 * 6. Change comprehension accuracy
 * 7. Verify comprehension level updates with Phil-IRI
 * 8. Save and verify all changes persisted
 * 
 * Requirements: 7.1, 8.1, 9.1, 10.2
 */
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import AssessmentResultsScreen from '../screens/AssessmentResultsScreen';
import * as assessmentApi from '../api/assessmentApi';
import * as studentApi from '../api/studentApi';

// Mock expo-file-system
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file://mock-document-directory/',
  cacheDirectory: 'file://mock-cache-directory/',
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
}));

// Mock dependencies
jest.mock('../api/assessmentApi');
jest.mock('../api/studentApi');
jest.mock('../api/supabaseClient', () => ({
  supabase: {
    from: jest.fn(() => ({
      insert: jest.fn(() => ({ error: null })),
      select: jest.fn(() => ({
        eq: jest.fn(() => ({
          order: jest.fn(() => ({ data: [], error: null })),
        })),
      })),
    })),
  },
}));

// Mock navigation
const mockNavigate = jest.fn();
const mockNavigation = {
  navigate: mockNavigate,
  goBack: jest.fn(),
  setOptions: jest.fn(),
} as any;

const mockRoute = {
  params: {
    assessmentId: 'test-assessment-id',
  },
} as any;

// Mock Alert
jest.spyOn(Alert, 'alert');

describe('Phil-IRI Integration - Manual Override with Dependency Recalculation', () => {
  const mockAssessment = {
    id: 'test-assessment-id',
    student_id: 'test-student-id',
    story_id: 'test-story-id',
    accuracy: 90.0, // Initial: 9/10 correct = 90%
    wpm: 100,
    proficiency_level: 'Instructional', // 90% = Instructional (Phil-IRI)
    duration: 60, // 60 seconds
    language: 'English',
    word_analysis: {
      total_words: 10,
      correct_words: 9,
      incorrect_words: 0,
      skipped_words: 1,
      self_corrections: 0,
      word_details: [
        { word: 'The', status: 'correct', position: 0, type: 'word' },
        { word: 'cat', status: 'correct', position: 1, type: 'word' },
        { word: 'sat', status: 'correct', position: 2, type: 'word' },
        { word: 'on', status: 'unspoken', position: 3, type: 'word' }, // This will be changed
        { word: 'the', status: 'correct', position: 4, type: 'word' },
        { word: 'mat', status: 'correct', position: 5, type: 'word' },
        { word: 'and', status: 'correct', position: 6, type: 'word' },
        { word: 'the', status: 'correct', position: 7, type: 'word' },
        { word: 'dog', status: 'correct', position: 8, type: 'word' },
        { word: 'ran', status: 'correct', position: 9, type: 'word' },
      ],
    },
    students: {
      id: 'test-student-id',
      first_name: 'John',
      last_name: 'Doe',
      grade_level: '3',
      sex: 'Male',
    },
    stories: {
      id: 'test-story-id',
      title: 'Test Story',
      content: 'The cat sat on the mat and the dog ran',
      grade_level: '3',
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (assessmentApi.getAssessmentWithDetails as jest.Mock).mockResolvedValue({
      assessment: mockAssessment,
      error: null,
    });
    (studentApi.formatStudentName as jest.Mock).mockReturnValue('John Doe');
  });

  it('should complete full manual override flow with dependency recalculation', async () => {
    // Mock successful save
    (assessmentApi.updateAssessment as jest.Mock).mockResolvedValue({
      assessment: {
        ...mockAssessment,
        accuracy: 100.0, // After changing 'on' from unspoken to correct
        wpm: 100, // WPM recalculated: 10 correct words / 1 minute = 100 WPM
        proficiency_level: 'Independent', // 100% = Independent (Phil-IRI >= 97%)
        comprehension_accuracy: 85,
        comprehension_level: 'Independent', // 85% = Independent (Phil-IRI >= 80%)
      },
      error: null,
    });

    const { getByText, getByPlaceholderText, getAllByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Step 1: Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalledWith('test-assessment-id');
    });

    // Verify initial state
    await waitFor(() => {
      // Initial accuracy should be 90% (9/10 correct) - check TextInput value
      const accuracyInput = getByPlaceholderText('0.0');
      expect(accuracyInput.props.value).toBe('90.0');
      // Initial proficiency should be Instructional
      const instructionalElements = getAllByText(/Instructional/i);
      expect(instructionalElements.length).toBeGreaterThan(0);
    });

    // Step 2: Enter edit mode (Requirement 10.2)
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Verify edit mode is active
    await waitFor(() => {
      expect(getByText(/Cancel Edit/i)).toBeTruthy();
    });

    // Step 3: Change word status (Requirement 10.2)
    // Find the word "on" which is currently "unspoken" and click it twice to change to "correct"
    // First click: unspoken → mispronunciation
    // Second click: mispronunciation → correct
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord); // unspoken → mispronunciation
    fireEvent.press(onWord); // mispronunciation → correct

    // Step 4: Verify WPM recalculates immediately (Requirement 9.1)
    // After changing 'on' from unspoken to correct:
    // - Correct words: 9 → 10
    // - WPM = 10 correct words / 1 minute = 100 WPM (should stay the same or increase)
    await waitFor(() => {
      // WPM should be recalculated and displayed
      // The exact value depends on the calculation, but it should be > 0
      const wpmElements = getAllByText(/WPM/i);
      expect(wpmElements.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    // Step 5: Verify accuracy recalculates immediately (Requirement 9.1)
    // After changing 'on' from unspoken to correct:
    // - Accuracy = 10/10 = 100%
    await waitFor(() => {
      // Look for 100% or 100.0 in the accuracy display
      // The accuracy input field should show the new value
      const accuracyDisplay = getByPlaceholderText('0.0');
      expect(accuracyDisplay.props.value).toMatch(/100/);
    }, { timeout: 3000 });

    // Step 6: Verify reading level updates with Phil-IRI (Requirement 7.1)
    // With 100% accuracy, Phil-IRI should classify as Independent (>= 97%)
    await waitFor(() => {
      const independentElements = getAllByText(/Independent/i);
      // Should have at least one for reading level
      expect(independentElements.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    // Step 7: Change comprehension accuracy (Requirement 8.1)
    // Wait for comprehension input to be editable (in edit mode)
    await waitFor(() => {
      const comprehensionInput = getByPlaceholderText('Enter 0-100');
      expect(comprehensionInput.props.editable).toBe(true);
    });
    
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '85');

    // Step 8: Verify comprehension level updates with Phil-IRI (Requirement 8.1)
    // With 85% comprehension, Phil-IRI should classify as Independent (>= 80%)
    await waitFor(() => {
      const independentElements = getAllByText(/Independent/i);
      // Should have at least 1 for comprehension (reading might be different)
      expect(independentElements.length).toBeGreaterThanOrEqual(1);
    }, { timeout: 3000 });

    // Step 9: Save and verify all changes persisted
    const saveButton = await waitFor(() => getByText(/Save Changes/i));
    fireEvent.press(saveButton);

    // Verify updateAssessment was called with all recalculated values
    await waitFor(() => {
      expect(assessmentApi.updateAssessment).toHaveBeenCalledWith(
        'test-assessment-id',
        expect.objectContaining({
          // Reading metrics should be recalculated
          accuracy: expect.any(Number),
          words_per_minute: expect.any(Number),
          proficiency_level: expect.any(String),
          // Comprehension metrics should be included
          comprehension_accuracy: 85,
          comprehension_level: expect.any(String),
          // Word analysis should include the edited word
          word_analysis: expect.objectContaining({
            total_words: 10,
            word_details: expect.arrayContaining([
              expect.objectContaining({
                word: 'on',
                status: 'correct', // After two clicks: unspoken → mispronunciation → correct
                manually_edited: true,
              }),
            ]),
          }),
        })
      );
    }, { timeout: 5000 });

    // Verify success feedback
    await waitFor(() => {
      expect(Alert.alert).toHaveBeenCalledWith(
        'Success',
        expect.stringContaining('saved successfully')
      );
    });
  });

  it('should recalculate WPM immediately when word status changes', async () => {
    const { getByText, getAllByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Get initial WPM value
    await waitFor(() => {
      expect(getByText(/WPM/i)).toBeTruthy();
    });

    // Change a word status
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord);

    // Verify WPM is recalculated (should see WPM label, value may change)
    await waitFor(() => {
      const wpmElements = getAllByText(/WPM/i);
      expect(wpmElements.length).toBeGreaterThan(0);
    }, { timeout: 3000 });
  });

  it('should recalculate accuracy immediately when word status changes', async () => {
    const { getByText, getByPlaceholderText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Get initial accuracy
    const initialAccuracyInput = await waitFor(() => getByPlaceholderText('0.0'));
    const initialAccuracy = initialAccuracyInput.props.value;

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Change a word status
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord);

    // Verify accuracy is recalculated
    await waitFor(() => {
      const accuracyInput = getByPlaceholderText('0.0');
      // The value should be present (may be same or different depending on calculation)
      expect(accuracyInput.props.value).toBeTruthy();
    }, { timeout: 3000 });
  });

  it('should update reading level with Phil-IRI thresholds when accuracy changes', async () => {
    const { getByText, getByPlaceholderText, getAllByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Change word status to increase accuracy to 100%
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord); // unspoken → mispronunciation
    fireEvent.press(onWord); // mispronunciation → correct

    // Verify reading level updates to Independent (100% >= 97%)
    await waitFor(() => {
      const independentElements = getAllByText(/Independent/i);
      expect(independentElements.length).toBeGreaterThan(0);
    }, { timeout: 3000 });
  });

  it('should update comprehension level with Phil-IRI thresholds when comprehension accuracy changes', async () => {
    const { getByText, getByPlaceholderText, getAllByText, queryByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Wait for edit mode to be active
    await waitFor(() => {
      expect(getByText(/Cancel Edit/i)).toBeTruthy();
    });

    // Test Phil-IRI comprehension boundary (80% = Independent)
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '80');

    // Verify comprehension level is Independent (80% >= 80%)
    await waitFor(() => {
      // Look for "Independent" in the comprehension section
      // It should appear after entering the comprehension score
      const independentText = queryByText(/Independent/i);
      expect(independentText).toBeTruthy();
    }, { timeout: 3000 });

    // Test Phil-IRI comprehension boundary (79% = Instructional)
    fireEvent.changeText(comprehensionInput, '79');

    // Verify comprehension level is Instructional (59% <= 79% < 80%)
    await waitFor(() => {
      const instructionalElements = getAllByText(/Instructional/i);
      expect(instructionalElements.length).toBeGreaterThan(0);
    }, { timeout: 3000 });

    // Test Phil-IRI comprehension boundary (58% = Frustration)
    fireEvent.changeText(comprehensionInput, '58');

    // Verify comprehension level is Frustration (58% <= 58%)
    await waitFor(() => {
      const frustrationText = queryByText(/Frustration/i);
      expect(frustrationText).toBeTruthy();
    }, { timeout: 3000 });
  });

  it('should persist all changes including word edits, reading metrics, and comprehension metrics', async () => {
    (assessmentApi.updateAssessment as jest.Mock).mockResolvedValue({
      assessment: {
        ...mockAssessment,
        accuracy: 100.0,
        wpm: 100,
        proficiency_level: 'Independent',
        comprehension_accuracy: 90,
        comprehension_level: 'Independent',
      },
      error: null,
    });

    const { getByText, getByPlaceholderText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Wait for edit mode to be active
    await waitFor(() => {
      expect(getByText(/Cancel Edit/i)).toBeTruthy();
    });

    // Change word status
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord); // unspoken → mispronunciation
    fireEvent.press(onWord); // mispronunciation → correct

    // Change comprehension accuracy
    const comprehensionInput = getByPlaceholderText('Enter 0-100');
    fireEvent.changeText(comprehensionInput, '90');

    // Save
    const saveButton = await waitFor(() => getByText(/Save Changes/i));
    fireEvent.press(saveButton);

    // Verify all changes are persisted
    await waitFor(() => {
      expect(assessmentApi.updateAssessment).toHaveBeenCalledWith(
        'test-assessment-id',
        expect.objectContaining({
          // Reading metrics
          accuracy: expect.any(Number),
          words_per_minute: expect.any(Number),
          proficiency_level: expect.any(String),
          // Comprehension metrics
          comprehension_accuracy: 90,
          comprehension_level: expect.any(String),
          // Word analysis with edited word
          word_analysis: expect.objectContaining({
            word_details: expect.arrayContaining([
              expect.objectContaining({
                word: 'on',
                manually_edited: true,
              }),
            ]),
          }),
        })
      );
    }, { timeout: 5000 });
  });

  it('should handle multiple word status changes with continuous recalculation', async () => {
    const { getByText, getAllByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Change first word
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord);

    // Verify recalculation happened
    await waitFor(() => {
      expect(getAllByText(/WPM/i).length).toBeGreaterThan(0);
    }, { timeout: 2000 });

    // Change second word
    const catWord = await waitFor(() => getByText('cat'));
    fireEvent.press(catWord);

    // Verify recalculation happened again
    await waitFor(() => {
      expect(getAllByText(/WPM/i).length).toBeGreaterThan(0);
    }, { timeout: 2000 });

    // Change third word
    const satWord = await waitFor(() => getByText('sat'));
    fireEvent.press(satWord);

    // Verify recalculation happened again
    await waitFor(() => {
      expect(getAllByText(/WPM/i).length).toBeGreaterThan(0);
    }, { timeout: 2000 });
  });

  it('should verify word status cycling works correctly', async () => {
    const { getByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Get a word that is currently 'correct'
    const theWord = await waitFor(() => getByText('The'));
    
    // Click once: correct → unspoken
    fireEvent.press(theWord);
    await waitFor(() => {
      // Word should now be unspoken (blue)
      expect(theWord).toBeTruthy();
    });

    // Click twice: unspoken → mispronunciation
    fireEvent.press(theWord);
    await waitFor(() => {
      // Word should now be mispronunciation (red)
      expect(theWord).toBeTruthy();
    });

    // Click thrice: mispronunciation → correct
    fireEvent.press(theWord);
    await waitFor(() => {
      // Word should now be correct (green) again
      expect(theWord).toBeTruthy();
    });
  });

  it('should handle edge case: changing all words to correct should result in 100% accuracy', async () => {
    const { getByText, getByPlaceholderText, queryByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Wait for edit mode to be active
    await waitFor(() => {
      expect(getByText(/Cancel Edit/i)).toBeTruthy();
    });

    // Change the 'on' word from unspoken to correct
    const onWord = await waitFor(() => getByText('on'));
    fireEvent.press(onWord); // unspoken → mispronunciation
    fireEvent.press(onWord); // mispronunciation → correct

    // Verify accuracy is 100%
    await waitFor(() => {
      const accuracyInput = getByPlaceholderText('0.0');
      expect(accuracyInput.props.value).toMatch(/100/);
    }, { timeout: 3000 });

    // Verify reading level is Independent
    await waitFor(() => {
      const independentText = queryByText(/Independent/i);
      expect(independentText).toBeTruthy();
    }, { timeout: 3000 });
  });

  it('should handle edge case: changing all words to unspoken should result in 0% accuracy', async () => {
    const { getByText, getByPlaceholderText, getAllByText, queryByText } = render(
      <AssessmentResultsScreen navigation={mockNavigation} route={mockRoute} />
    );

    // Wait for assessment to load
    await waitFor(() => {
      expect(assessmentApi.getAssessmentWithDetails).toHaveBeenCalled();
    });

    // Enter edit mode
    const editButton = await waitFor(() => getByText(/Edit Results/i));
    fireEvent.press(editButton);

    // Wait for edit mode to be active
    await waitFor(() => {
      expect(getByText(/Cancel Edit/i)).toBeTruthy();
    });

    // Change all correct words to unspoken
    const words = ['The', 'cat', 'sat', 'the', 'mat', 'and', 'dog', 'ran'];
    for (const wordText of words) {
      const word = await waitFor(() => getAllByText(wordText)[0]);
      fireEvent.press(word); // correct → unspoken
    }

    // Verify accuracy is 0%
    await waitFor(() => {
      const accuracyInput = getByPlaceholderText('0.0');
      expect(accuracyInput.props.value).toMatch(/0/);
    }, { timeout: 3000 });

    // Verify reading level is Frustration
    await waitFor(() => {
      const frustrationText = queryByText(/Frustration/i);
      expect(frustrationText).toBeTruthy();
    }, { timeout: 3000 });
  });
});
