import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, UserPlus, User, GraduationCap, Hash, Calendar } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

const AddStudent = () => {
  const [name, setName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [section, setSection] = useState('');
  const [age, setAge] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();

  const generateStudentId = () => {
    const timestamp = Date.now().toString();
    const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `STU${timestamp}${randomNum}`;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate name length (max 64 characters)
    if (name.length > 64) {
      toast({
        title: "Error",
        description: "Student name cannot exceed 64 characters.",
        variant: "destructive",
      });
      return;
    }

    // Validate age (numbers only, max 30)
    const ageNum = parseInt(age);
    if (!age || isNaN(ageNum) || ageNum > 30 || ageNum < 5) {
      toast({
        title: "Error",
        description: "Age must be a number between 5 and 30.",
        variant: "destructive",
      });
      return;
    }
    
    if (!name || !gradeLevel || !section || !age) {
      toast({
        title: "Error",
        description: "Please fill in all fields.",
        variant: "destructive",
      });
      return;
    }

    if (!user?.id) {
      toast({
        title: "Authentication Error",
        description: "You must be logged in to add students.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const studentId = generateStudentId();
      
      const { error } = await supabase
        .from('students')
        .insert({
          name: name.trim(),
          student_id: studentId,
          year_level: gradeLevel,
          section,
          age: ageNum,
          teacher_id: user.id
        });

      if (error) {
        console.error('Error adding student:', error);
        toast({
          title: "Error",
          description: "Failed to add student. Please try again.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Student Added",
        description: `${name} has been successfully added.`,
      });

      // Reset form
      setName('');
      setGradeLevel('');
      setSection('');
      setAge('');
    } catch (error) {
      console.error('Error adding student:', error);
      toast({
        title: "Error",
        description: "Failed to add student. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-100 via-orange-200 to-orange-300 relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-20 left-10 w-32 h-32 bg-purple-300 rounded-full blur-2xl"></div>
        <div className="absolute bottom-32 right-16 w-24 h-24 bg-blue-300 rounded-full blur-xl"></div>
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
            <h1 className="text-2xl font-bold text-blue-600 tracking-wide">Add Student</h1>
          </div>

          {/* Form Card */}
          <Card className="bg-white/90 backdrop-blur-sm shadow-xl border-2 border-white/50 rounded-3xl overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-purple-50 border-b border-white/50">
              <CardTitle className="text-blue-600 flex items-center text-xl">
                <UserPlus className="h-6 w-6 mr-3 text-blue-500" />
                Student Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 sm:p-8">
              <form onSubmit={handleSave} className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="name" className="text-blue-600 font-semibold flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Name
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="bg-white/80 border-2 border-blue-200/50 rounded-xl px-4 py-3 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 transition-all duration-300"
                    placeholder="Enter student name"
                    maxLength={64}
                  />
                  <p className="text-xs text-gray-500 mt-1">{name.length}/64 characters</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gradeLevel" className="text-blue-600 font-semibold flex items-center gap-2">
                    <GraduationCap className="h-4 w-4" />
                    Grade Level
                  </Label>
                  <Select value={gradeLevel} onValueChange={setGradeLevel}>
                    <SelectTrigger className="bg-white/80 border-2 border-blue-200/50 rounded-xl px-4 py-3 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 transition-all duration-300">
                      <SelectValue placeholder="Select grade level" />
                    </SelectTrigger>
                    <SelectContent className="bg-white/95 backdrop-blur-sm border-2 border-blue-200/50 rounded-xl shadow-xl">
                      <SelectItem value="Grade 1" className="rounded-lg">Grade 1</SelectItem>
                      <SelectItem value="Grade 2" className="rounded-lg">Grade 2</SelectItem>
                      <SelectItem value="Grade 3" className="rounded-lg">Grade 3</SelectItem>
                      <SelectItem value="Grade 4" className="rounded-lg">Grade 4</SelectItem>
                      <SelectItem value="Grade 5" className="rounded-lg">Grade 5</SelectItem>
                      <SelectItem value="Grade 6" className="rounded-lg">Grade 6</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="section" className="text-blue-600 font-semibold flex items-center gap-2">
                    <Hash className="h-4 w-4" />
                    Section
                  </Label>
                  <Select value={section} onValueChange={setSection}>
                    <SelectTrigger className="bg-white/80 border-2 border-blue-200/50 rounded-xl px-4 py-3 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 transition-all duration-300">
                      <SelectValue placeholder="Select section" />
                    </SelectTrigger>
                    <SelectContent className="bg-white/95 backdrop-blur-sm border-2 border-blue-200/50 rounded-xl shadow-xl">
                      <SelectItem value="Section A" className="rounded-lg">Section A</SelectItem>
                      <SelectItem value="Section B" className="rounded-lg">Section B</SelectItem>
                      <SelectItem value="Section C" className="rounded-lg">Section C</SelectItem>
                      <SelectItem value="Section D" className="rounded-lg">Section D</SelectItem>
                      <SelectItem value="Section E" className="rounded-lg">Section E</SelectItem>
                      <SelectItem value="Section F" className="rounded-lg">Section F</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="age" className="text-blue-600 font-semibold flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Age
                  </Label>
                  <Input
                    id="age"
                    type="number"
                    value={age}
                    onChange={(e) => {
                      const value = e.target.value;
                      // Only allow numbers
                      if (value === '' || (/^\d+$/.test(value) && parseInt(value) <= 30)) {
                        setAge(value);
                      }
                    }}
                    className="bg-white/80 border-2 border-blue-200/50 rounded-xl px-4 py-3 focus:border-blue-400 focus:ring-2 focus:ring-blue-200 transition-all duration-300"
                    placeholder="Enter age (5-30)"
                    min="5"
                    max="30"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-8 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white py-4 rounded-2xl text-lg font-semibold shadow-xl border-2 border-white/20 transition-all duration-300 hover:scale-105 hover:shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  <UserPlus className="h-5 w-5 mr-2" />
                  {isSubmitting ? 'Saving...' : 'Save Student'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default AddStudent;