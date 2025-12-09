import React from 'react';
import { render } from '@testing-library/react-native';
import StoryDisplay from '../StoryDisplay';
import { Story } from '../../types/assessment';

describe('StoryDisplay', () => {
  const mockStory: Story = {
    id: '1',
    title: 'The Little Red Hen',
    content: 'Once upon a time, there was a little red hen who lived on a farm.',
    grade_level: 'Grade 2',
    language_category: 'Fiction',
    word_count: 15,
  };

  it('should render story content', () => {
    const { getByText } = render(<StoryDisplay story={mockStory} />);

    expect(getByText('The Little Red Hen')).toBeTruthy();
    expect(
      getByText('Once upon a time, there was a little red hen who lived on a farm.')
    ).toBeTruthy();
  });

  it('should display metadata when showMetadata is true', () => {
    const { getByText } = render(<StoryDisplay story={mockStory} showMetadata={true} />);

    expect(getByText('Grade Level:')).toBeTruthy();
    expect(getByText('Grade 2')).toBeTruthy();
    expect(getByText('Category:')).toBeTruthy();
    expect(getByText('Fiction')).toBeTruthy();
    expect(getByText('Words:')).toBeTruthy();
    expect(getByText('15')).toBeTruthy();
  });

  it('should hide metadata when showMetadata is false', () => {
    const { queryByText } = render(<StoryDisplay story={mockStory} showMetadata={false} />);

    expect(queryByText('The Little Red Hen')).toBeNull();
    expect(queryByText('Grade Level:')).toBeNull();
  });

  it('should render story with all metadata fields', () => {
    const { getByText } = render(<StoryDisplay story={mockStory} />);

    expect(getByText(mockStory.title)).toBeTruthy();
    expect(getByText(mockStory.grade_level)).toBeTruthy();
    expect(getByText(mockStory.language_category)).toBeTruthy();
    expect(getByText(mockStory.word_count.toString())).toBeTruthy();
  });
});
