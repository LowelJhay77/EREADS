import { fetchTeachers, fetchSystemLogs, fetchStories, fetchDashboardStatistics } from '../adminApi';
import { supabase } from '../supabaseClient';

// Mock the supabase client
jest.mock('../supabaseClient', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

describe('Admin API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('fetchTeachers', () => {
    it('should fetch all teachers successfully', async () => {
      const mockTeachers = [
        {
          id: '1',
          email: 'teacher1@test.com',
          name: 'Teacher One',
          created_at: '2024-01-01',
          is_active: true,
        },
        {
          id: '2',
          email: 'teacher2@test.com',
          name: 'Teacher Two',
          created_at: '2024-01-02',
          is_active: true,
        },
      ];

      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockResolvedValue({
        data: mockTeachers,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        eq: mockEq,
      });
      mockEq.mockReturnValue({
        order: mockOrder,
      });

      const result = await fetchTeachers();

      expect(supabase.from).toHaveBeenCalledWith('profiles');
      expect(mockSelect).toHaveBeenCalledWith('id, email, name, created_at, is_active');
      expect(mockEq).toHaveBeenCalledWith('role', 'teacher');
      expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false });
      expect(result.teachers).toEqual(mockTeachers);
      expect(result.error).toBeNull();
    });

    it('should handle errors when fetching teachers', async () => {
      const mockError = new Error('Database error');

      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockResolvedValue({
        data: null,
        error: mockError,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        eq: mockEq,
      });
      mockEq.mockReturnValue({
        order: mockOrder,
      });

      const result = await fetchTeachers();

      expect(result.teachers).toBeNull();
      expect(result.error).toBe(mockError);
    });

    it('should return empty array when no teachers exist', async () => {
      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        eq: mockEq,
      });
      mockEq.mockReturnValue({
        order: mockOrder,
      });

      const result = await fetchTeachers();

      expect(result.teachers).toEqual([]);
      expect(result.error).toBeNull();
    });
  });

  describe('fetchSystemLogs', () => {
    it('should fetch system logs with default limit', async () => {
      const mockLogs = [
        {
          id: '1',
          event_type: 'user_login',
          description: 'User logged in',
          user_id: 'user1',
          user_email: 'user@test.com',
          created_at: '2024-01-01',
          metadata: { role: 'teacher' },
        },
        {
          id: '2',
          event_type: 'student_created',
          description: 'Student created',
          user_id: 'user1',
          user_email: 'user@test.com',
          created_at: '2024-01-02',
          metadata: { student_name: 'John Doe' },
        },
      ];

      const mockSelect = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockReturnThis();
      const mockLimit = jest.fn().mockResolvedValue({
        data: mockLogs,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        order: mockOrder,
      });
      mockOrder.mockReturnValue({
        limit: mockLimit,
      });

      const result = await fetchSystemLogs();

      expect(supabase.from).toHaveBeenCalledWith('system_logs');
      expect(mockSelect).toHaveBeenCalledWith('*');
      expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false });
      expect(mockLimit).toHaveBeenCalledWith(50);
      expect(result.logs).toEqual(mockLogs);
      expect(result.error).toBeNull();
    });

    it('should fetch system logs with custom limit', async () => {
      const mockLogs = [
        {
          id: '1',
          event_type: 'user_login',
          description: 'User logged in',
          user_id: 'user1',
          user_email: 'user@test.com',
          created_at: '2024-01-01',
          metadata: {},
        },
      ];

      const mockSelect = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockReturnThis();
      const mockLimit = jest.fn().mockResolvedValue({
        data: mockLogs,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        order: mockOrder,
      });
      mockOrder.mockReturnValue({
        limit: mockLimit,
      });

      const result = await fetchSystemLogs(10);

      expect(mockLimit).toHaveBeenCalledWith(10);
      expect(result.logs).toEqual(mockLogs);
    });

    it('should handle errors when fetching logs', async () => {
      const mockError = new Error('Database error');

      const mockSelect = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockReturnThis();
      const mockLimit = jest.fn().mockResolvedValue({
        data: null,
        error: mockError,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        order: mockOrder,
      });
      mockOrder.mockReturnValue({
        limit: mockLimit,
      });

      const result = await fetchSystemLogs();

      expect(result.logs).toBeNull();
      expect(result.error).toBe(mockError);
    });
  });

  describe('fetchStories', () => {
    it('should fetch all stories successfully', async () => {
      const mockStories = [
        {
          id: '1',
          title: 'The Quick Brown Fox',
          content: 'The quick brown fox jumps over the lazy dog.',
          grade_level: '1',
          language_category: 'English',
          word_count: 9,
          created_at: '2024-01-01',
        },
        {
          id: '2',
          title: 'The Little Red Hen',
          content: 'Once upon a time...',
          grade_level: '2',
          language_category: 'English',
          word_count: 50,
          created_at: '2024-01-02',
        },
      ];

      const mockSelect = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockResolvedValue({
        data: mockStories,
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        order: mockOrder,
      });

      const result = await fetchStories();

      expect(supabase.from).toHaveBeenCalledWith('stories');
      expect(mockSelect).toHaveBeenCalledWith('*');
      expect(mockOrder).toHaveBeenCalledWith('grade_level', { ascending: true });
      expect(result.stories).toEqual(mockStories);
      expect(result.error).toBeNull();
    });

    it('should handle errors when fetching stories', async () => {
      const mockError = new Error('Database error');

      const mockSelect = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockResolvedValue({
        data: null,
        error: mockError,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        order: mockOrder,
      });

      const result = await fetchStories();

      expect(result.stories).toBeNull();
      expect(result.error).toBe(mockError);
    });

    it('should return empty array when no stories exist', async () => {
      const mockSelect = jest.fn().mockReturnThis();
      const mockOrder = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      });

      (supabase.from as jest.Mock).mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({
        order: mockOrder,
      });

      const result = await fetchStories();

      expect(result.stories).toEqual([]);
      expect(result.error).toBeNull();
    });
  });

  describe('fetchDashboardStatistics', () => {
    it('should fetch all dashboard statistics successfully', async () => {
      const mockSelect = jest.fn().mockReturnThis();
      const mockEq = jest.fn().mockReturnThis();
      const mockGte = jest.fn().mockReturnThis();
      const mockLt = jest.fn().mockResolvedValue({
        count: 0,
        error: null,
      });

      // Mock for teachers count
      const teachersChain = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ count: 5, error: null }),
      };

      // Mock for stories count
      const storiesChain = {
        select: jest.fn().mockResolvedValue({ count: 10, error: null }),
      };

      // Mock for total assessments count
      const assessmentsChain = {
        select: jest.fn().mockResolvedValue({ count: 25, error: null }),
      };

      // Mock for today's assessments count
      const todayAssessmentsChain = {
        select: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        lt: jest.fn().mockResolvedValue({ count: 3, error: null }),
      };

      let callCount = 0;
      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        callCount++;
        if (table === 'profiles' && callCount === 1) return teachersChain;
        if (table === 'stories' && callCount === 2) return storiesChain;
        if (table === 'assessments' && callCount === 3) return assessmentsChain;
        if (table === 'assessments' && callCount === 4) return todayAssessmentsChain;
        return { select: mockSelect };
      });

      const result = await fetchDashboardStatistics();

      expect(result.statistics).toEqual({
        totalTeachers: 5,
        totalStories: 10,
        totalAssessments: 25,
        todayAssessments: 3,
      });
      expect(result.error).toBeNull();
    });

    it('should handle error when fetching teacher count fails', async () => {
      const mockError = new Error('Database error');

      const teachersChain = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ count: null, error: mockError }),
      };

      const storiesChain = {
        select: jest.fn().mockResolvedValue({ count: 10, error: null }),
      };

      const assessmentsChain = {
        select: jest.fn().mockResolvedValue({ count: 25, error: null }),
      };

      const todayAssessmentsChain = {
        select: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        lt: jest.fn().mockResolvedValue({ count: 3, error: null }),
      };

      let callCount = 0;
      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        callCount++;
        if (table === 'profiles' && callCount === 1) return teachersChain;
        if (table === 'stories' && callCount === 2) return storiesChain;
        if (table === 'assessments' && callCount === 3) return assessmentsChain;
        if (table === 'assessments' && callCount === 4) return todayAssessmentsChain;
        return { select: jest.fn() };
      });

      const result = await fetchDashboardStatistics();

      expect(result.statistics).toBeNull();
      expect(result.error).toBe(mockError);
    });

    it('should handle error when fetching stories count fails', async () => {
      const mockError = new Error('Database error');

      const teachersChain = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ count: 5, error: null }),
      };

      const storiesChain = {
        select: jest.fn().mockResolvedValue({ count: null, error: mockError }),
      };

      const assessmentsChain = {
        select: jest.fn().mockResolvedValue({ count: 25, error: null }),
      };

      const todayAssessmentsChain = {
        select: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        lt: jest.fn().mockResolvedValue({ count: 3, error: null }),
      };

      let callCount = 0;
      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        callCount++;
        if (table === 'profiles' && callCount === 1) return teachersChain;
        if (table === 'stories' && callCount === 2) return storiesChain;
        if (table === 'assessments' && callCount === 3) return assessmentsChain;
        if (table === 'assessments' && callCount === 4) return todayAssessmentsChain;
        return { select: jest.fn() };
      });

      const result = await fetchDashboardStatistics();

      expect(result.statistics).toBeNull();
      expect(result.error).toBe(mockError);
    });

    it('should return zero counts when tables are empty', async () => {
      const teachersChain = {
        select: jest.fn().mockReturnThis(),
        eq: jest.fn().mockResolvedValue({ count: 0, error: null }),
      };

      const storiesChain = {
        select: jest.fn().mockResolvedValue({ count: 0, error: null }),
      };

      const assessmentsChain = {
        select: jest.fn().mockResolvedValue({ count: 0, error: null }),
      };

      const todayAssessmentsChain = {
        select: jest.fn().mockReturnThis(),
        gte: jest.fn().mockReturnThis(),
        lt: jest.fn().mockResolvedValue({ count: 0, error: null }),
      };

      let callCount = 0;
      (supabase.from as jest.Mock).mockImplementation((table: string) => {
        callCount++;
        if (table === 'profiles' && callCount === 1) return teachersChain;
        if (table === 'stories' && callCount === 2) return storiesChain;
        if (table === 'assessments' && callCount === 3) return assessmentsChain;
        if (table === 'assessments' && callCount === 4) return todayAssessmentsChain;
        return { select: jest.fn() };
      });

      const result = await fetchDashboardStatistics();

      expect(result.statistics).toEqual({
        totalTeachers: 0,
        totalStories: 0,
        totalAssessments: 0,
        todayAssessments: 0,
      });
      expect(result.error).toBeNull();
    });
  });
});
