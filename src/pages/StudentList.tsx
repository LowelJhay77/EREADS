import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Users, User, ChevronRight, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

interface Student {
  id: string;
  name: string;
  student_id: string;
  year_level: string;
  section: string;
  age: number;
  created_at: string;
  teacher_id: string;
}

interface Assessment {
  id: string;
  student_name: string;
  grade_level: string;
}

type ViewLevel = 'grades' | 'sections' | 'students';

const StudentList = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentView, setCurrentView] = useState<ViewLevel>('grades');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [selectedSection, setSelectedSection] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const loadData = async () => {
      if (!user?.id) return;

      try {
        // Fetch students from Supabase
        const { data: studentsData, error: studentsError } = await supabase
          .from('students')
          .select('*')
          .eq('teacher_id', user.id)
          .order('created_at', { ascending: false });

        if (studentsError) {
          console.error('Error fetching students:', studentsError);
        } else {
          setStudents(studentsData || []);
        }

        // Fetch assessments from Supabase
        const { data: assessmentsData, error: assessmentsError } = await supabase
          .from('assessments')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (assessmentsError) {
          console.error('Error fetching assessments:', assessmentsError);
        } else {
          setAssessments(assessmentsData || []);
        }
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [user?.id]);

  // Get grade distribution with assessment counts
  const getGradeDistribution = () => {
    const grades = ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'];
    return grades.map(grade => {
      const studentsInGrade = students.filter(student => student.year_level === grade);
      const assessmentsInGrade = assessments.filter(assessment => assessment.grade_level === grade);
      return {
        grade,
        studentCount: studentsInGrade.length,
        assessmentCount: assessmentsInGrade.length
      };
    });
  };

  // Get section distribution for selected grade
  const getSectionDistribution = () => {
    const sections = ['Section A', 'Section B', 'Section C', 'Section D', 'Section E', 'Section F'];
    return sections.map(section => {
      const studentsInSection = students.filter(
        student => student.year_level === selectedGrade && student.section === section
      );
      const assessmentsInSection = assessments.filter(assessment => {
        const student = students.find(s => s.name === assessment.student_name);
        return student && student.year_level === selectedGrade && student.section === section;
      });
      return {
        section,
        studentCount: studentsInSection.length,
        assessmentCount: assessmentsInSection.length
      };
    });
  };

  // Get students in selected grade and section
  const getStudentsInSection = () => {
    return students.filter(
      student => student.year_level === selectedGrade && student.section === selectedSection
    ).filter(student =>
      student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      student.student_id.includes(searchTerm)
    );
  };

  const handleGradeClick = (grade: string) => {
    setSelectedGrade(grade);
    setCurrentView('sections');
    setSearchTerm('');
  };

  const handleSectionClick = (section: string) => {
    setSelectedSection(section);
    setCurrentView('students');
    setSearchTerm('');
  };

  const handleBackToGrades = () => {
    setCurrentView('grades');
    setSelectedGrade('');
    setSelectedSection('');
    setSearchTerm('');
  };

  const handleBackToSections = () => {
    setCurrentView('sections');
    setSelectedSection('');
    setSearchTerm('');
  };

  const renderBreadcrumb = () => {
    return (
      <div className="flex items-center space-x-2 mb-4 text-sm text-blue-600">
        <Button
          variant="ghost"
          onClick={handleBackToGrades}
          className={`p-1 ${currentView === 'grades' ? 'font-bold' : 'hover:underline'}`}
        >
          Grades
        </Button>
        {currentView !== 'grades' && (
          <>
            <ChevronRight className="h-4 w-4" />
            <Button
              variant="ghost"
              onClick={handleBackToSections}
              className={`p-1 ${currentView === 'sections' ? 'font-bold' : 'hover:underline'}`}
            >
              {selectedGrade}
            </Button>
          </>
        )}
        {currentView === 'students' && (
          <>
            <ChevronRight className="h-4 w-4" />
            <span className="font-bold">{selectedSection}</span>
          </>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-100 via-orange-200 to-orange-300 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-blue-600">Loading students...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-100 via-orange-200 to-orange-300 relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 right-10 w-32 h-32 bg-blue-300 rounded-full blur-2xl"></div>
        <div className="absolute bottom-40 left-10 w-24 h-24 bg-purple-300 rounded-full blur-xl"></div>
      </div>

      <div className="relative z-10 p-4 pb-24">
        <div className="max-w-md mx-auto">
          {/* Header */}
          <div className="flex items-center mb-8 bg-white/20 backdrop-blur-sm rounded-2xl p-4 shadow-lg border border-white/30">
            <Button
              variant="ghost"
              onClick={() => navigate('/dashboard')}
              className="p-2 text-blue-600 hover:bg-white/50 rounded-xl mr-3 transition-all duration-300 hover:scale-110"
            >
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <h1 className="text-2xl font-bold text-blue-600 tracking-wide">Student List</h1>
          </div>

          {/* Breadcrumb */}
          {currentView !== 'grades' && renderBreadcrumb()}

          {/* Search Bar - only show for students view */}
          {currentView === 'students' && (
            <div className="relative mb-8">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-blue-400 h-5 w-5 z-10" />
                <Input
                  type="text"
                  placeholder="Search by name or ID"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-12 pr-4 py-3 bg-white/90 backdrop-blur-sm rounded-2xl shadow-lg border-2 border-white/50 text-blue-600 placeholder:text-blue-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-200 transition-all duration-300"
                />
              </div>
            </div>
          )}

          {/* Grade Distribution View */}
          {currentView === 'grades' && (
            <Card className="mb-8 bg-white/90 backdrop-blur-sm shadow-xl border-2 border-white/50 rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 border-b border-white/50">
                <CardTitle className="text-blue-600 flex items-center text-lg">
                  <Users className="h-6 w-6 mr-3 text-blue-500" />
                  Grade Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {getGradeDistribution().map((gradeData, index) => (
                    <div 
                      key={gradeData.grade}
                      onClick={() => handleGradeClick(gradeData.grade)}
                      className="flex items-center justify-between p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl border-2 border-blue-200/50 shadow-md hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold text-sm">{gradeData.grade.split(' ')[1]}</span>
                        </div>
                        <div>
                          <h3 className="font-bold text-blue-800">{gradeData.grade}</h3>
                          <p className="text-sm text-blue-600">{gradeData.studentCount} students</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="bg-gradient-to-br from-orange-100 to-orange-200 rounded-xl px-3 py-2">
                          <p className="text-sm font-bold text-orange-700">{gradeData.assessmentCount} assessments</p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-blue-400 mt-2 mx-auto" />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Section Distribution View */}
          {currentView === 'sections' && (
            <Card className="mb-8 bg-white/90 backdrop-blur-sm shadow-xl border-2 border-white/50 rounded-2xl overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 border-b border-white/50">
                <CardTitle className="text-blue-600 flex items-center text-lg">
                  <Users className="h-6 w-6 mr-3 text-blue-500" />
                  {selectedGrade} - Section Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                <div className="space-y-4">
                  {getSectionDistribution().map((sectionData, index) => (
                    <div 
                      key={sectionData.section}
                      onClick={() => handleSectionClick(sectionData.section)}
                      className="flex items-center justify-between p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl border-2 border-blue-200/50 shadow-md hover:shadow-lg transition-all duration-300 hover:scale-105 cursor-pointer"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-blue-500 rounded-full flex items-center justify-center">
                          <span className="text-white font-bold text-sm">{sectionData.section.split(' ')[1]}</span>
                        </div>
                        <div>
                          <h3 className="font-bold text-blue-800">{sectionData.section}</h3>
                          <p className="text-sm text-blue-600">{sectionData.studentCount} students</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="bg-gradient-to-br from-orange-100 to-orange-200 rounded-xl px-3 py-2">
                          <p className="text-sm font-bold text-orange-700">{sectionData.assessmentCount} assessments</p>
                        </div>
                        <ChevronRight className="h-5 w-5 text-blue-400 mt-2 mx-auto" />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Student List View */}
          {currentView === 'students' && (
            <div className="space-y-4">
              {getStudentsInSection().length === 0 ? (
                <Card className="bg-white/90 backdrop-blur-sm shadow-xl border-2 border-white/50 rounded-2xl overflow-hidden">
                  <CardContent className="text-center py-12">
                    <div className="bg-gradient-to-br from-blue-100 to-purple-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                      <Users className="h-10 w-10 text-blue-400" />
                    </div>
                    <p className="text-blue-600 text-lg font-medium">
                      {searchTerm ? 'No students found matching your search.' : `No students in ${selectedGrade} ${selectedSection} yet.`}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                getStudentsInSection().map((student, index) => (
                  <Card 
                    key={student.id} 
                    className="bg-white/90 backdrop-blur-sm shadow-lg hover:shadow-xl border-2 border-white/50 rounded-2xl overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:-translate-y-1"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <CardContent className="p-5">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center shadow-lg">
                            <User className="h-6 w-6 text-white" />
                          </div>
                          <div>
                            <h3 className="font-bold text-blue-800 text-lg">{student.name}</h3>
                            <p className="text-blue-600 font-medium">{student.year_level} • {student.section}</p>
                            <p className="text-blue-400 text-sm">ID: {student.student_id}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="bg-gradient-to-br from-orange-100 to-orange-200 rounded-xl px-3 py-2 mb-2 shadow-sm">
                            <p className="text-sm font-bold text-orange-700">Age: {student.age}</p>
                          </div>
                          <p className="text-xs text-blue-400 bg-blue-50 rounded-lg px-2 py-1">
                            Added: {new Date(student.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default StudentList;