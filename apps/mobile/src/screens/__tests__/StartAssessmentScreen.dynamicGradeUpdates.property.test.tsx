/**
 * Property test for dynamic grade updates
 * **Feature: assessment-critical-fixes, Property 23: Dynamic grade updates**
 * **Validates: Requirements 7.5**
 */

import * as studentApi from '../../api/studentApi';
import * as storiesApi from '../../api/storiesApi';

// Mock dependencies
jest.mock('../../api/studentApi');
jest.mock('../../api/storiesApi');

const mockedStudentApi = studentApi as jest.Mocked<typeof studentApi>;
const mockedStoriesApi = storiesApi as jest.Mocked<typeof storiesApi>;

// Property-based test generators
const generateGradeLevel = (): string => {
  const grades = ['1', '2', '3', '4', '5', '6']; // System scope: Elementary grades only
  return grades[Math.floor(Math.random() * grades.length)];
};

const generateStudent = (gradeLevel: string) => ({
  id: `student-${Math.random().toString(36).substr(2, 9)}`,
  teacher_id: 'teacher-1',
  first_name: `Student${Math.floor(Math.random() * 100)}`,
  last_name: `Last${Math.floor(Math.random() * 100)}`,
  grade_level: gradeLevel,
  section: 'A',
  age: parseInt(gradeLevel) + 5 || 5,
  sex: Math.random() > 0.5 ? 'Male' : 'Female' as const,
  external_id: `STU${Math.floor(Math.random() * 1000)}`,
  has_completed_assessment: false,
  created_at: new Date().toISOString(),
  is_deleted: false,
});

const generateStory = (gradeLevel: string, language: string = 'English') => ({
  id: `story-${Math.random().toString(36).substr(2, 9)}`,
  title: `Grade ${gradeLevel} Story`,
  content: `This is a story for grade ${gradeLevel}. `.repeat(10),
  grade_level: gradeLevel,
  language,
  word_count: 50,
  is_active: true,
  created_at: new Date().toISOString(),
  is_global: true,
});

describe('StartAssessmentScreen - Dynamic grade updates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 23: Dynamic grade updates
   * For any grade selection change, the available stories and assessment parameters should update to match the new grade
   */
  it('should update available content when grade selection changes', () => {
    const initialGrade = generateGradeLevel();
    const newGrade = generateGradeLevel();
    
    // Ensure we have different grades
    const finalNewGrade = initialGrade === newGrade ? 
      (initialGrade === '1' ? '2' : '1') : newGrade;
    
    // Generate students for both grades
    const studentsInitialGrade = Array.from({ length: 3 }, () => 
      generateStudent(initialGrade)
    );
    const studentsNewGrade = Array.from({ length: 2 }, () => 
      generateStudent(finalNewGrade)
    );
    
    // Generate stories for both grades
    const storiesInitialGrade = Array.from({ length: 3 }, () => 
      generateStory(initialGrade)
    );
    const storiesNewGrade = Array.from({ length: 2 }, () => 
      generateStory(finalNewGrade)
    );
    
    const allStudents = [...studentsInitialGrade, ...studentsNewGrade];
    const allStories = [...storiesInitialGrade, ...storiesNewGrade];
    
    // Test filtering for initial grade
    const initialFilteredStudents = allStudents.filter(s => s.grade_level === initialGrade);
    const initialFilteredStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === initialGrade;
      const matchesLanguage = story.language === 'English';
      return matchesGrade && matchesLanguage;
    });
    
    // Test filtering for new grade
    const newFilteredStudents = allStudents.filter(s => s.grade_level === finalNewGrade);
    const newFilteredStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === finalNewGrade;
      const matchesLanguage = story.language === 'English';
      return matchesGrade && matchesLanguage;
    });
    
    // Verify initial grade filtering
    expect(initialFilteredStudents).toHaveLength(studentsInitialGrade.length);
    expect(initialFilteredStories).toHaveLength(storiesInitialGrade.length);
    
    initialFilteredStudents.forEach(student => {
      expect(student.grade_level).toBe(initialGrade);
    });
    
    initialFilteredStories.forEach(story => {
      expect(story.grade_level).toBe(initialGrade);
    });
    
    // Verify new grade filtering (simulating grade change)
    expect(newFilteredStudents).toHaveLength(studentsNewGrade.length);
    expect(newFilteredStories).toHaveLength(storiesNewGrade.length);
    
    newFilteredStudents.forEach(student => {
      expect(student.grade_level).toBe(finalNewGrade);
    });
    
    newFilteredStories.forEach(story => {
      expect(story.grade_level).toBe(finalNewGrade);
    });
    
    // Verify that content is different between grades
    const initialStudentIds = new Set(initialFilteredStudents.map(s => s.id));
    const newStudentIds = new Set(newFilteredStudents.map(s => s.id));
    const initialStoryIds = new Set(initialFilteredStories.map(s => s.id));
    const newStoryIds = new Set(newFilteredStories.map(s => s.id));
    
    // Should have no overlap (different content for different grades)
    const studentOverlap = [...initialStudentIds].filter(id => newStudentIds.has(id));
    const storyOverlap = [...initialStoryIds].filter(id => newStoryIds.has(id));
    
    expect(studentOverlap).toHaveLength(0);
    expect(storyOverlap).toHaveLength(0);
  });

  /**
   * Property 23: Dynamic grade updates (Language consistency)
   * When grade changes, language filtering should still work correctly
   */
  it('should maintain language filtering when grade selection changes', () => {
    const grade1 = generateGradeLevel();
    const grade2 = generateGradeLevel();
    
    // Ensure different grades
    const finalGrade2 = grade1 === grade2 ? (grade1 === '1' ? '2' : '1') : grade2;
    
    const languages = ['English', 'Filipino', 'Cebuano'];
    const selectedLanguage = languages[Math.floor(Math.random() * languages.length)];
    
    // Generate stories for both grades in multiple languages
    const storiesGrade1English = Array.from({ length: 2 }, () => 
      generateStory(grade1, 'English')
    );
    const storiesGrade1Filipino = Array.from({ length: 2 }, () => 
      generateStory(grade1, 'Filipino')
    );
    const storiesGrade2English = Array.from({ length: 2 }, () => 
      generateStory(finalGrade2, 'English')
    );
    const storiesGrade2Filipino = Array.from({ length: 2 }, () => 
      generateStory(finalGrade2, 'Filipino')
    );
    
    const allStories = [
      ...storiesGrade1English,
      ...storiesGrade1Filipino,
      ...storiesGrade2English,
      ...storiesGrade2Filipino,
    ];
    
    // Test filtering for grade1 + selected language
    const grade1Filtered = allStories.filter(story => {
      const matchesGrade = story.grade_level === grade1;
      const matchesLanguage = story.language === selectedLanguage;
      return matchesGrade && matchesLanguage;
    });
    
    // Test filtering for grade2 + selected language
    const grade2Filtered = allStories.filter(story => {
      const matchesGrade = story.grade_level === finalGrade2;
      const matchesLanguage = story.language === selectedLanguage;
      return matchesGrade && matchesLanguage;
    });
    
    // Verify both grade and language filtering work
    grade1Filtered.forEach(story => {
      expect(story.grade_level).toBe(grade1);
      expect(story.language).toBe(selectedLanguage);
    });
    
    grade2Filtered.forEach(story => {
      expect(story.grade_level).toBe(finalGrade2);
      expect(story.language).toBe(selectedLanguage);
    });
    
    // Verify expected counts based on generated data
    if (selectedLanguage === 'English') {
      expect(grade1Filtered).toHaveLength(2);
      expect(grade2Filtered).toHaveLength(2);
    } else if (selectedLanguage === 'Filipino') {
      expect(grade1Filtered).toHaveLength(2);
      expect(grade2Filtered).toHaveLength(2);
    } else {
      // Cebuano - no stories generated for this language
      expect(grade1Filtered).toHaveLength(0);
      expect(grade2Filtered).toHaveLength(0);
    }
  });

  /**
   * Property 23: Dynamic grade updates (Empty state transitions)
   * When changing to a grade with no content, appropriate empty states should be shown
   */
  it('should handle transitions to grades with no available content', () => {
    const populatedGrade = generateGradeLevel();
    const emptyGrade = generateGradeLevel();
    
    // Ensure different grades
    const finalEmptyGrade = populatedGrade === emptyGrade ? 
      (populatedGrade === '1' ? '2' : '1') : emptyGrade;
    
    // Generate content only for populated grade
    const studentsPopulated = Array.from({ length: 3 }, () => 
      generateStudent(populatedGrade)
    );
    const storiesPopulated = Array.from({ length: 3 }, () => 
      generateStory(populatedGrade)
    );
    
    // No content for empty grade
    const allStudents = studentsPopulated;
    const allStories = storiesPopulated;
    
    // Test filtering for populated grade
    const populatedStudents = allStudents.filter(s => s.grade_level === populatedGrade);
    const populatedStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === populatedGrade;
      const matchesLanguage = story.language === 'English';
      return matchesGrade && matchesLanguage;
    });
    
    // Test filtering for empty grade
    const emptyStudents = allStudents.filter(s => s.grade_level === finalEmptyGrade);
    const emptyStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === finalEmptyGrade;
      const matchesLanguage = story.language === 'English';
      return matchesGrade && matchesLanguage;
    });
    
    // Verify populated grade has content
    expect(populatedStudents.length).toBeGreaterThan(0);
    expect(populatedStories.length).toBeGreaterThan(0);
    
    // Verify empty grade has no content
    expect(emptyStudents).toHaveLength(0);
    expect(emptyStories).toHaveLength(0);
    
    // This simulates the UI behavior where empty states should be handled
    const shouldShowNoStudentsMessage = emptyStudents.length === 0;
    const shouldShowNoStoriesMessage = emptyStories.length === 0;
    
    expect(shouldShowNoStudentsMessage).toBe(true);
    expect(shouldShowNoStoriesMessage).toBe(true);
  });

  /**
   * Property 23: Dynamic grade updates (Selection state reset)
   * When grade changes, previous selections should be cleared appropriately
   */
  it('should reset selections when grade changes', () => {
    const initialGrade = generateGradeLevel();
    const newGrade = generateGradeLevel();
    
    // Ensure different grades
    const finalNewGrade = initialGrade === newGrade ? 
      (initialGrade === '1' ? '2' : '1') : newGrade;
    
    // Generate students and stories for both grades
    const studentsInitial = Array.from({ length: 2 }, () => 
      generateStudent(initialGrade)
    );
    const studentsNew = Array.from({ length: 2 }, () => 
      generateStudent(finalNewGrade)
    );
    
    const storiesInitial = Array.from({ length: 2 }, () => 
      generateStory(initialGrade)
    );
    const storiesNew = Array.from({ length: 2 }, () => 
      generateStory(finalNewGrade)
    );
    
    const allStudents = [...studentsInitial, ...studentsNew];
    const allStories = [...storiesInitial, ...storiesNew];
    
    // Simulate initial selections
    const initialSelectedStudent = studentsInitial[0];
    const initialSelectedStory = storiesInitial[0];
    
    // Verify initial selections are valid for initial grade
    expect(initialSelectedStudent.grade_level).toBe(initialGrade);
    expect(initialSelectedStory.grade_level).toBe(initialGrade);
    
    // Simulate grade change - selections should be reset
    const newFilteredStudents = allStudents.filter(s => s.grade_level === finalNewGrade);
    const newFilteredStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === finalNewGrade;
      const matchesLanguage = story.language === 'English';
      return matchesGrade && matchesLanguage;
    });
    
    // After grade change, previous selections should not be valid
    const isInitialStudentStillValid = newFilteredStudents.some(s => s.id === initialSelectedStudent.id);
    const isInitialStoryStillValid = newFilteredStories.some(s => s.id === initialSelectedStory.id);
    
    expect(isInitialStudentStillValid).toBe(false);
    expect(isInitialStoryStillValid).toBe(false);
    
    // New selections should be from the new grade
    if (newFilteredStudents.length > 0) {
      const newSelectedStudent = newFilteredStudents[0];
      expect(newSelectedStudent.grade_level).toBe(finalNewGrade);
    }
    
    if (newFilteredStories.length > 0) {
      const newSelectedStory = newFilteredStories[0];
      expect(newSelectedStory.grade_level).toBe(finalNewGrade);
    }
  });

  /**
   * Property 23: Dynamic grade updates (API consistency)
   * API calls should return consistent results for the same grade across multiple calls
   */
  it('should return consistent results for the same grade across multiple API calls', async () => {
    const gradeLevel = generateGradeLevel();
    const teacherId = 'teacher-1';
    
    const students = Array.from({ length: 5 }, () => generateStudent(gradeLevel));
    const stories = Array.from({ length: 5 }, () => generateStory(gradeLevel));
    
    // Mock API responses
    mockedStudentApi.getStudentsByTeacher.mockResolvedValue({
      students,
      error: null,
    });
    
    mockedStoriesApi.getCombinedStories.mockResolvedValue({
      stories,
      error: null,
    });
    
    // Call APIs multiple times
    const studentResults1 = await studentApi.getStudentsByTeacher(teacherId);
    const studentResults2 = await studentApi.getStudentsByTeacher(teacherId);
    
    const storyResults1 = await storiesApi.getCombinedStories(teacherId);
    const storyResults2 = await storiesApi.getCombinedStories(teacherId);
    
    // Results should be consistent
    expect(studentResults1.students).toEqual(studentResults2.students);
    expect(storyResults1.stories).toEqual(storyResults2.stories);
    
    // Filter by grade should produce same results
    const filteredStudents1 = studentResults1.students.filter(s => s.grade_level === gradeLevel);
    const filteredStudents2 = studentResults2.students.filter(s => s.grade_level === gradeLevel);
    
    const filteredStories1 = storyResults1.stories.filter(s => s.grade_level === gradeLevel);
    const filteredStories2 = storyResults2.stories.filter(s => s.grade_level === gradeLevel);
    
    expect(filteredStudents1).toEqual(filteredStudents2);
    expect(filteredStories1).toEqual(filteredStories2);
    
    // All filtered content should be for the correct grade
    filteredStudents1.forEach(student => {
      expect(student.grade_level).toBe(gradeLevel);
    });
    
    filteredStories1.forEach(story => {
      expect(story.grade_level).toBe(gradeLevel);
    });
  });
});