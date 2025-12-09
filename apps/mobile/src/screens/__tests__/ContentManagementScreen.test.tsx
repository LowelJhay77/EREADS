import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import ContentManagementScreen from '../ContentManagementScreen';
import * as storiesApi from '../../api/storiesApi';

// Mock the stories API
jest.mock('../../api/storiesApi');

// Mock navigation
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
  }),
}));

describe('ContentManagementScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render content management screen', async () => {
    (storiesApi.getGlobalStories as jest.Mock).mockResolvedValue({
      stories: [],
      error: null,
    });

    render(<ContentManagementScreen />);
    
    await waitFor(() => {
      expect(screen.getByText(/no global stories found/i)).toBeTruthy();
    });
  });

  it('should display loading state initially', () => {
    (storiesApi.getGlobalStories as jest.Mock).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<ContentManagementScreen />);
    
    expect(screen.getByText(/loading/i)).toBeTruthy();
  });

  it('should display stories when loaded', async () => {
    const mockStories = [
      {
        id: '1',
        title: 'The Quick Brown Fox',
        content: 'The quick brown fox jumps over the lazy dog.',
        grade_level: '1',
        language: 'English',
        word_count: 9,
        created_at: '2024-01-01',
      },
      {
        id: '2',
        title: 'The Little Red Hen',
        content: 'Once upon a time there was a little red hen.',
        grade_level: '2',
        language: 'English',
        word_count: 10,
        created_at: '2024-01-02',
      },
    ];

    (storiesApi.getGlobalStories as jest.Mock).mockResolvedValue({
      stories: mockStories,
      error: null,
    });

    render(<ContentManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText('The Quick Brown Fox')).toBeTruthy();
      expect(screen.getByText('The Little Red Hen')).toBeTruthy();
    });
  });

  it('should display story metadata', async () => {
    const mockStories = [
      {
        id: '1',
        title: 'Test Story',
        content: 'Test content',
        grade_level: '1',
        language: 'English',
        word_count: 2,
        created_at: '2024-01-01',
      },
    ];

    (storiesApi.getGlobalStories as jest.Mock).mockResolvedValue({
      stories: mockStories,
      error: null,
    });

    render(<ContentManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText('Test Story')).toBeTruthy();
      expect(screen.getByText(/grade 1/i)).toBeTruthy();
      expect(screen.getByText(/english/i)).toBeTruthy();
      expect(screen.getByText(/2 words/i)).toBeTruthy();
    });
  });

  it('should display error message when fetch fails', async () => {
    (storiesApi.getGlobalStories as jest.Mock).mockResolvedValue({
      stories: null,
      error: new Error('Failed to fetch stories'),
    });

    render(<ContentManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText(/failed to load stories/i)).toBeTruthy();
    });
  });

  it('should display empty state when no stories exist', async () => {
    (storiesApi.getGlobalStories as jest.Mock).mockResolvedValue({
      stories: [],
      error: null,
    });

    render(<ContentManagementScreen />);

    await waitFor(() => {
      expect(screen.getByText(/no global stories found/i)).toBeTruthy();
    });
  });
});
