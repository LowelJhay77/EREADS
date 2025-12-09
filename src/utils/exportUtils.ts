
import { Student, Assessment } from '@/types';
import * as XLSX from 'xlsx';

// Security validation for data export
const validateExportData = (data: any[]) => {
  if (!Array.isArray(data)) {
    throw new Error('Export data must be an array');
  }
  
  if (data.length === 0) {
    throw new Error('No data to export');
  }

  // Check for sensitive data patterns
  const sensitivePatterns = [
    /password/i,
    /secret/i,
    /token/i,
    /key/i,
    /hash/i
  ];

  data.forEach((row, index) => {
    Object.keys(row).forEach(key => {
      if (sensitivePatterns.some(pattern => pattern.test(key))) {
        throw new Error(`Sensitive data detected in export: ${key} at row ${index + 1}`);
      }
    });
  });

  return true;
};

export const exportToCSV = (data: any[], filename: string) => {
  validateExportData(data);

  const headers = Object.keys(data[0]).join(',');
  const csvContent = [headers, ...data.map(row => 
    Object.values(row).map(value => {
      // Handle different data types properly
      if (value === null || value === undefined) return '';
      if (Array.isArray(value)) return `"${value.join('; ')}"`;
      if (typeof value === 'object') return `"${JSON.stringify(value)}"`;
      const stringValue = String(value);
      return stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n') 
        ? `"${stringValue.replace(/"/g, '""')}"` 
        : stringValue;
    }).join(',')
  )].join('\n');

  // Add BOM for proper encoding
  const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
};

export const exportToExcel = (data: any[], filename: string) => {
  validateExportData(data);

  // Create a new workbook
  const workbook = XLSX.utils.book_new();
  
  // Convert data to worksheet
  const worksheet = XLSX.utils.json_to_sheet(data);
  
  // Add metadata and security info
  const metaSheet = XLSX.utils.json_to_sheet([
    { 
      ExportedAt: new Date().toISOString(),
      TotalRecords: data.length,
      SecurityValidated: 'PASSED',
      ExportedBy: 'ERead Assessment System'
    }
  ]);
  
  // Add the worksheets to the workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  XLSX.utils.book_append_sheet(workbook, metaSheet, 'Export Info');
  
  // Write the file
  XLSX.writeFile(workbook, filename);
};

export const exportAllData = async (teacherId?: string) => {
  try {
    if (!teacherId) {
      throw new Error('Teacher ID is required for data export');
    }

    // Get data from RxDB first, fallback to localStorage
    let students: Student[] = [];
    let assessments: Assessment[] = [];

    try {
      const { getDatabase } = await import('@/lib/rxdb');
      const db = await getDatabase();
      
      const studentDocs = await db.students
        .find({
          selector: {
            teacherId
          }
        })
        .exec();
      
      const assessmentDocs = await db.assessments
        .find({
          selector: {
            teacherId
          }
        })
        .exec();
      
      students = studentDocs.map((doc: any) => doc.toJSON());
      assessments = assessmentDocs.map((doc: any) => doc.toJSON());
    } catch (rxdbError) {
      console.warn('RxDB export failed, using localStorage:', rxdbError);
      const storageKey = `students_${teacherId}`;
      const assessmentKey = `assessments_${teacherId}`;
      students = JSON.parse(localStorage.getItem(storageKey) || '[]');
      assessments = JSON.parse(localStorage.getItem(assessmentKey) || '[]');
    }

    if (students.length === 0 && assessments.length === 0) {
      throw new Error('No data to export');
    }

    const combinedData = [
      ...students.map(student => ({
        Type: 'Student Profile',
        ID: student.id,
        Name: student.name,
        'Grade Level': student.gradeLevel,
        Section: student.section || 'N/A',
        Age: student.age,
        'Date Added': new Date(student.dateAdded).toLocaleDateString(),
        'Story Title': '',
        Accuracy: '',
        'Fluency Score': '',
        'Pronunciation Score': '',
        'Reading Speed (WPM)': '',
        'Total Words': '',
        'Correct Words': '',
        'Needs Improvement': '',
        'Mispronounced Words': '',
        'Assessment Date': ''
      })),
      ...assessments.map(assessment => ({
        Type: 'Assessment Record',
        ID: assessment.id || 'N/A',
        Name: assessment.student || assessment.student_name,
        'Grade Level': assessment.gradeLevel || assessment.grade_level || 'N/A',
        Section: 'N/A',
        Age: 'N/A',
        'Date Added': 'N/A',
        'Story Title': assessment.storyTitle || assessment.story_title,
        Accuracy: `${assessment.accuracy || 0}%`,
        'Fluency Score': `${assessment.fluencyScore || assessment.fluency_score || 0}%`,
        'Pronunciation Score': `${assessment.pronunciationScore || assessment.pronunciation_score || 0}%`,
        'Reading Speed (WPM)': assessment.wordsPerMinute || assessment.words_per_minute || 0,
        'Total Words': assessment.totalWords || assessment.total_words || 0,
        'Correct Words': assessment.correctWords || assessment.correct_words || 0,
        'Needs Improvement': assessment.needsImprovementWords || assessment.needs_improvement_words || 0,
        'Mispronounced Words': Array.isArray(assessment.mispronounced) 
          ? assessment.mispronounced.join('; ') 
          : (assessment.mispronounced || ''),
        'Assessment Date': new Date(assessment.date).toLocaleDateString()
      }))
    ];

    exportToExcel(combinedData, `e-read-data-export-${Date.now()}.xlsx`);
  } catch (error) {
    console.error('Export failed:', error);
    throw error;
  }
};

export const exportAssessment = (assessment: Assessment) => {
  const wordAnalysisData = assessment.wordAnalysis || assessment.word_analysis || [];
  
  const detailedData = [{
    'Assessment ID': assessment.id,
    'Student Name': assessment.student || assessment.student_name,
    'Story Title': assessment.storyTitle || assessment.story_title,
    'Grade Level': assessment.gradeLevel || assessment.grade_level,
    'Assessment Date': new Date(assessment.date).toLocaleDateString(),
    'Duration (seconds)': assessment.duration,
    'Overall Accuracy': `${assessment.accuracy}%`,
    'Fluency Score': `${assessment.fluencyScore || assessment.fluency_score || 0}%`,
    'Pronunciation Score': `${assessment.pronunciationScore || assessment.pronunciation_score || 0}%`,
    'Words Per Minute': assessment.wordsPerMinute || assessment.words_per_minute || 0,
    'Total Words': assessment.totalWords || assessment.total_words || wordAnalysisData.length,
    'Correct Words': assessment.correctWords || assessment.correct_words || 0,
    'Needs Improvement': assessment.needsImprovementWords || assessment.needs_improvement_words || 0,
    'Mispronounced Words': Array.isArray(assessment.mispronounced) 
      ? assessment.mispronounced.join('; ') 
      : (assessment.mispronounced || ''),
    'Transcribed Text': assessment.transcribedText || assessment.transcribed_text || 'N/A'
  }];

  // If word analysis is available, create a separate sheet for it
  if (wordAnalysisData.length > 0) {
    const workbook = XLSX.utils.book_new();
    
    // Main assessment sheet
    const assessmentSheet = XLSX.utils.json_to_sheet(detailedData);
    XLSX.utils.book_append_sheet(workbook, assessmentSheet, 'Assessment Summary');
    
    // Word analysis sheet
    const wordData = wordAnalysisData.map((word: any, index: number) => ({
      'Word Position': index + 1,
      'Original Word': word.original || word.text,
      'Cleaned Word': word.cleaned || word.original || word.text,
      'Status': word.status,
      'Word Length': (word.original || word.text)?.length || 0
    }));
    
    const wordSheet = XLSX.utils.json_to_sheet(wordData);
    XLSX.utils.book_append_sheet(workbook, wordSheet, 'Word Analysis');
    
    XLSX.writeFile(workbook, `detailed-assessment-${assessment.id}-${Date.now()}.xlsx`);
  } else {
    exportToExcel(detailedData, `assessment-${assessment.id}-${Date.now()}.xlsx`);
  }
};
