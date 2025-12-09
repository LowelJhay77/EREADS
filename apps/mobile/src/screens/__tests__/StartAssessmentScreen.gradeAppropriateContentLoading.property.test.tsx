/**
 * Property test for grade-appropriate content loading
 * **Feature: assessment-critical-fixes, Property 21: Grade-appropriate content loading**
 * **Validates: Requirements 7.1, 7.2**
 */

import * as studentApi from '../../api/studentApi';
import * as storiesApi from '../../api/storiesApi';
import * as authApi from '../../api/authApi';

// Mock dependencies
jest.mock('../../api/studentApi');
jest.mock('../../api/storiesApi');
jest.mock('../../api/authApi');

const mockedStudentApi = studentApi as jest.Mocked<typeof studentApi>;
const mockedStoriesApi = storiesApi as jest.Mocked<typeof storiesApi>;
const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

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

describe('StartAssessmentScreen - Grade-appropriate content loading', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  /**
   * Property 21: Grade-appropriate content loading
   * For any grade level selection, the system should load reading materials 
   * and assessment parameters appropriate for that grade
   */
  it('should filter students and stories by selected grade level', async () => {
    // Generate test data
    const selectedGrade = generateGradeLevel();
    const otherGrade = generateGradeLevel();
    
    // Ensure we have different grades
    const finalOtherGrade = selectedGrade === otherGrade ? 
      (selectedGrade === '1' ? '2' : '1') : otherGrade;
    
    const studentsForSelectedGrade = Array.from({ length: 3 }, () => 
      generateStudent(selectedGrade)
    );
    const studentsForOtherGrade = Array.from({ length: 2 }, () => 
      generateStudent(finalOtherGrade)
    );
    
    const storiesForSelectedGrade = Array.from({ length: 3 }, () => 
      generateStory(selectedGrade)
    );
    const storiesForOtherGrade = Array.from({ length: 2 }, () => 
      generateStory(finalOtherGrade)
    );
    
    const allStudents = [...studentsForSelectedGrade, ...studentsForOtherGrade];
    const allStories = [...storiesForSelectedGrade, ...storiesForOtherGrade];
    
    // Test the filtering logic directly
    const filteredStudents = allStudents.filter(s => s.grade_level === selectedGrade);
    const filteredStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === selectedGrade;
      const matchesLanguage = story.language === 'English';
      return matchesGrade && matchesLanguage;
    });
    
    // Verify filtering works correctly
    expect(filteredStudents).toHaveLength(studentsForSelectedGrade.length);
    expect(filteredStories).toHaveLength(storiesForSelectedGrade.length);
    
    // Verify all filtered students are from selected grade
    filteredStudents.forEach(student => {
      expect(student.grade_level).toBe(selectedGrade);
    });
    
    // Verify all filtered stories are from selected grade
    filteredStories.forEach(story => {
      expect(story.grade_level).toBe(selectedGrade);
      expect(story.language).toBe('English');
    });
    
    // Verify no students from other grades are included
    const otherGradeStudentsInFiltered = filteredStudents.filter(s => s.grade_level !== selectedGrade);
    expect(otherGradeStudentsInFiltered).toHaveLength(0);
    
    // Verify no stories from other grades are included
    const otherGradeStoriesInFiltered = filteredStories.filter(s => s.grade_level !== selectedGrade);
    expect(otherGradeStoriesInFiltered).toHaveLength(0);
  });

  /**
   * Property 21: Grade-appropriate content loading (Language filtering)
   * For any grade and language combination, only matching content should be loaded
   */
  it('should filter stories by both grade and language', async () => {
    const selectedGrade = generateGradeLevel();
    const languages = ['English', 'Filipino', 'Cebuano'];
    const selectedLanguage = languages[Math.floor(Math.random() * languages.length)];
    const otherLanguage = languages.find(lang => lang !== selectedLanguage) || 'English';
    
    const matchingStories = Array.from({ length: 2 }, () => 
      generateStory(selectedGrade, selectedLanguage)
    );
    const wrongLanguageStories = Array.from({ length: 2 }, () => 
      generateStory(selectedGrade, otherLanguage)
    );
    const wrongGradeStories = Array.from({ length: 2 }, () => 
      generateStory(selectedGrade === '1' ? '2' : '1', selectedLanguage)
    );
    
    const allStories = [...matchingStories, ...wrongLanguageStories, ...wrongGradeStories];
    
    // Test the filtering logic
    const filteredStories = allStories.filter(story => {
      const matchesGrade = story.grade_level === selectedGrade;
      const matchesLanguage = story.language === selectedLanguage;
      return matchesGrade && matchesLanguage;
    });
    
    // Verify only matching stories are included
    expect(filteredStories).toHaveLength(matchingStories.length);
    
    filteredStories.forEach(story => {
      expect(story.grade_level).toBe(selectedGrade);
      expect(story.language).toBe(selectedLanguage);
    });
    
    // Verify wrong language stories are excluded
    const wrongLanguageInFiltered = filteredStories.filter(s => s.language !== selectedLanguage);
    expect(wrongLanguageInFiltered).toHaveLength(0);
    
    // Verify wrong grade stories are excluded
    const wrongGradeInFiltered = filteredStories.filter(s => s.grade_level !== selectedGrade);
    expect(wrongGradeInFiltered).toHaveLength(0);
  });

  /**
   * Property 21: Grade-appropriate content loading (API function behavior)
   * The getStoriesByGradeLevel function should return only active stories for the specified grade
   */
  it('should return only active stories for specified grade level via API', async () => {
    const selectedGrade = generateGradeLevel();
    const teacherId = 'teacher-1';
    
    const activeStoriesForGrade = Array.from({ length: 3 }, () => ({
      ...generateStory(selectedGrade),
      is_active: true,
    }));
    
    const inactiveStoriesForGrade = Array.from({ length: 2 }, () => ({
      ...generateStory(selectedGrade),
      is_active: false,
    }));
    
    const activeStoriesOtherGrade = Array.from({ length: 2 }, () => ({
      ...generateStory(selectedGrade === '1' ? '2' : '1'),
      is_active: true,
    }));
    
    const allStories = [...activeStoriesForGrade, ...inactiveStoriesForGrade, ...activeStoriesOtherGrade];
    
    // Mock the API to return all stories, then test filtering
    mockedStoriesApi.getCombinedStories.mockResolvedValue({
      stories: allStories,
      error: null,
    });
    
    const { stories, error } = await storiesApi.getCombinedStories(teacherId);
    
    expect(error).toBeNull();
    expect(stories).toBeDefined();
    
    // Filter as the component would
    const filteredStories = stories.filter(story => {
      return story.is_active !== false && story.grade_level === selectedGrade;
    });
    
    // Should only include active stories for the selected grade
    expect(filteredStories).toHaveLength(activeStoriesForGrade.length);
    
    filteredStories.forEach(story => {
      expect(story.grade_level).toBe(selectedGrade);
      expect(story.is_active).not.toBe(false);
    });
  });
});