import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Student {
  id: string;
  name: string;
  student_id: string;
  year_level: string;
  section: string;
  age: number;
  created_at: string;
  teacher_id: string;
  // Legacy compatibility
  gradeLevel?: string;
  dateAdded?: string;
}

interface StudentSelectionProps {
  selectedStudent: string;
  students: Student[];
  onStudentChange: (studentId: string) => void;
}

export const StudentSelection: React.FC<StudentSelectionProps> = ({
  selectedStudent,
  students,
  onStudentChange
}) => {
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedSection, setSelectedSection] = useState('');

  // Group students by grade level (using year_level)
  const studentsByGrade = students.reduce((acc, student) => {
    const gradeLevel = student.year_level || student.gradeLevel || '';
    if (!acc[gradeLevel]) {
      acc[gradeLevel] = [];
    }
    acc[gradeLevel].push(student);
    return acc;
  }, {} as Record<string, Student[]>);

  // Get sections for selected grade
  const sectionsForGrade = selectedGrade && studentsByGrade[selectedGrade] 
    ? [...new Set(studentsByGrade[selectedGrade].map(s => s.section))].sort()
    : [];

  // Get students for selected grade and section
  const studentsForSection = selectedGrade && selectedSection 
    ? studentsByGrade[selectedGrade]?.filter(s => s.section === selectedSection) || []
    : [];

  const handleGradeChange = (grade: string) => {
    setSelectedGrade(grade);
    setSelectedSection('');
    onStudentChange(''); // Clear student selection when grade changes
  };

  const handleSectionChange = (section: string) => {
    setSelectedSection(section);
    onStudentChange(''); // Clear student selection when section changes
  };

  return (
    <Card className="mb-6 shadow-lg bg-white/90 backdrop-blur-sm border-2 border-white/50">
      <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 border-b border-white/50">
        <CardTitle className="text-blue-600">Select Student</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 p-6">
        {students.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-blue-600 font-medium">
              No students found. Please add students first in the Add Student page.
            </p>
            <p className="text-sm text-blue-400 mt-2">
              You can access the Add Student page from the Dashboard.
            </p>
          </div>
        ) : (
          <>
            <div>
              <label className="block text-blue-600 font-medium mb-2">Select Grade Level</label>
              <Select value={selectedGrade} onValueChange={handleGradeChange}>
                <SelectTrigger className="bg-white/80 border-2 border-blue-200/50 rounded-xl">
                  <SelectValue placeholder="Choose grade level" />
                </SelectTrigger>
                <SelectContent className="bg-white/95 backdrop-blur-sm border-2 border-blue-200/50 rounded-xl shadow-xl">
                  {Object.keys(studentsByGrade).sort().map((grade) => (
                    <SelectItem key={grade} value={grade} className="rounded-lg">
                      {grade}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedGrade && sectionsForGrade.length > 0 && (
              <div>
                <label className="block text-blue-600 font-medium mb-2">Select Section</label>
                <Select value={selectedSection} onValueChange={handleSectionChange}>
                  <SelectTrigger className="bg-white/80 border-2 border-blue-200/50 rounded-xl">
                    <SelectValue placeholder="Choose section" />
                  </SelectTrigger>
                  <SelectContent className="bg-white/95 backdrop-blur-sm border-2 border-blue-200/50 rounded-xl shadow-xl">
                    {sectionsForGrade.map((section) => (
                      <SelectItem key={section} value={section} className="rounded-lg">
                        {section}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedSection && studentsForSection.length > 0 && (
              <div>
                <label className="block text-blue-600 font-medium mb-2">Choose Student</label>
                <Select value={selectedStudent} onValueChange={onStudentChange}>
                  <SelectTrigger className="bg-white/80 border-2 border-blue-200/50 rounded-xl">
                    <SelectValue placeholder="Select a student" />
                  </SelectTrigger>
                  <SelectContent className="bg-white/95 backdrop-blur-sm border-2 border-blue-200/50 rounded-xl shadow-xl">
                    {studentsForSection.map((student) => (
                      <SelectItem key={student.id} value={student.id} className="rounded-lg">
                        <span className="font-medium">{student.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Show selection summary */}
            {selectedStudent && (
              <div className="mt-4 p-3 bg-green-50 rounded-xl border border-green-200">
                <div className="text-sm text-green-700">
                  <span className="font-medium">Selected:</span> {students.find(s => s.id === selectedStudent)?.name}
                  <br />
                  <span className="font-medium">Grade & Section:</span> {selectedGrade} - {selectedSection}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};