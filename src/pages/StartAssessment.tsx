import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { StudentSelection } from '@/components/assessment/StudentSelection';
import { AssessmentSetup } from '@/components/assessment/AssessmentSetup';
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
  // Legacy compatibility
  gradeLevel?: string;
  dateAdded?: string;
}

const StartAssessment = () => {
  const [selectedStudent, setSelectedStudent] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [category, setCategory] = useState('');
  const [selectedStory, setSelectedStory] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();

  // Load students from Supabase
  useEffect(() => {
    const loadStudents = async () => {
      if (!user?.id) {
        console.log('No user ID found, cannot load students');
        setLoading(false);
        return;
      }

      try {
        const { data: studentsData, error } = await supabase
          .from('students')
          .select('*')
          .eq('teacher_id', user.id)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching students:', error);
          toast({
            title: "Error",
            description: "Failed to load students. Please try again.",
            variant: "destructive",
          });
        } else {
          // Map to include legacy compatibility fields
          const mappedStudents = (studentsData || []).map(student => ({
            ...student,
            gradeLevel: student.year_level, // Legacy compatibility
            dateAdded: student.created_at    // Legacy compatibility
          }));
          setStudents(mappedStudents);
        }
      } catch (error) {
        console.error('Error loading students:', error);
        toast({
          title: "Error",
          description: "Failed to load students. Please try again.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };
    
    loadStudents();
  }, [user?.id, toast]);

  // Auto-fill grade level when student is selected
  useEffect(() => {
    if (selectedStudent) {
      const student = students.find(s => s.id === selectedStudent);
      if (student) {
        const gradeNumber = student.year_level.replace('Grade ', '');
        setGradeLevel(gradeNumber);
        // Clear story selection when student changes
        setSelectedStory('');
      }
    } else {
      setGradeLevel('');
      setSelectedStory('');
    }
  }, [selectedStudent, students]);

  // Clear story selection when category changes
  useEffect(() => {
    setSelectedStory('');
  }, [category]);

  // Grade-specific stories for each level
  const stories = {
    English: {
      '1': [
        { id: 'e1-1', title: 'My Cat', content: 'I have a cat. My cat is big. The cat is black. I love my cat. My cat loves me.' },
        { id: 'e1-2', title: 'The Red Ball', content: 'I see a red ball. The ball is big. I like the ball. The ball can roll. I play with the ball.' },
        { id: 'e1-3', title: 'My Mom', content: 'I love my mom. My mom is nice. She gives me food. She reads to me. My mom loves me.' },
        { id: 'e1-4', title: 'The Sun', content: 'The sun is hot. The sun is big. The sun is yellow. I can see the sun. The sun gives light.' },
        { id: 'e1-5', title: 'My Dog', content: 'I have a dog. My dog is small. The dog is brown. My dog can run. I play with my dog.' }
      ],
      '2': [
        { id: 'e2-1', title: 'The Happy Bird', content: 'There was a happy bird in the tree. The bird could sing very well. Every morning, the bird would sing for all the animals in the forest.' },
        { id: 'e2-2', title: 'My School Day', content: 'I wake up early for school. I eat breakfast with my family. At school, I learn to read and write. I play with my friends during recess.' },
        { id: 'e2-3', title: 'The Garden', content: 'My grandmother has a beautiful garden. She grows flowers and vegetables. I help her water the plants every afternoon when I visit her.' },
        { id: 'e2-4', title: 'The Lost Puppy', content: 'A little puppy was lost in the park. A kind girl found the puppy and gave it some water. She helped the puppy find its way back home.' },
        { id: 'e2-5', title: 'Making Friends', content: 'Tom was new at school. He felt shy and scared. But soon he met Anna who was very friendly. They became best friends and played together every day.' }
      ],
      '3': [
        { id: 'e3-1', title: 'The Brave Little Mouse', content: 'Once there lived a brave little mouse who was not afraid of the big cat. One day, the mouse helped save all the other mice by warning them about danger.' },
        { id: 'e3-2', title: 'The Magic Library', content: 'Sarah discovered a magic library where books could talk. The books told her amazing stories about faraway places and taught her many wonderful things about the world.' },
        { id: 'e3-3', title: 'The Helpful Neighbor', content: 'Mr. Garcia was always ready to help his neighbors. When Mrs. Santos got sick, he brought her groceries and medicine until she felt better again.' },
        { id: 'e3-4', title: 'The School Project', content: 'Maria and her classmates worked together on a science project about plants. They learned how plants grow and presented their findings to the whole school.' },
        { id: 'e3-5', title: 'The Forest Adventure', content: 'During their camping trip, the children went on a nature walk. They saw different animals and learned about taking care of the environment from their teacher.' }
      ],
      '4': [
        { id: 'e4-1', title: 'The Young Inventor', content: 'Alex loved to create new things from old materials. He invented a special device that could help his grandmother walk more easily, which made her very happy and proud of him.' },
        { id: 'e4-2', title: 'The Community Garden', content: 'The students decided to create a community garden in their neighborhood. They worked hard planting vegetables and flowers, and eventually shared their harvest with everyone in the community.' },
        { id: 'e4-3', title: 'The Science Fair', content: 'Linda spent weeks preparing for the science fair. She created an experiment about renewable energy and explained to everyone how solar panels work to generate electricity.' },
        { id: 'e4-4', title: 'The Cultural Festival', content: 'Every year, the school organized a cultural festival where students shared traditions from their families. They wore traditional clothes, performed dances, and prepared special foods.' },
        { id: 'e4-5', title: 'The Environmental Club', content: 'The environmental club at school organized a cleanup drive at the local beach. Students learned about pollution and how they can protect marine life by keeping the ocean clean.' }
      ],
      '5': [
        { id: 'e5-1', title: 'The Detective Mystery', content: 'Detective Sarah was investigating a mysterious case at the local museum. Someone had stolen an ancient artifact, and she had to use her observation skills and logical thinking to solve the crime.' },
        { id: 'e5-2', title: 'The Space Explorer', content: 'Captain Rodriguez was preparing for a mission to Mars. She had trained for years to become an astronaut and was excited about the opportunity to discover new things about the red planet.' },
        { id: 'e5-3', title: 'The Historical Discovery', content: 'While excavating near their school, archaeologists discovered ancient pottery and tools. The students learned about the people who lived in their area hundreds of years ago.' },
        { id: 'e5-4', title: 'The Technology Fair', content: 'Students at Roosevelt Elementary showcased their technological innovations at the annual fair. They demonstrated robots, apps, and other creative solutions to everyday problems.' },
        { id: 'e5-5', title: 'The Conservation Project', content: 'The fifth-grade class adopted a local endangered species for their conservation project. They researched the animals habitat, diet, and the challenges it faces in the wild.' }
      ],
      '6': [
        { id: 'e6-1', title: 'The Entrepreneurial Journey', content: 'Twelve-year-old Maya decided to start her own small business selling handmade jewelry. She learned about budgeting, marketing, and customer service while developing her entrepreneurial skills.' },
        { id: 'e6-2', title: 'The Scientific Breakthrough', content: 'Dr. Chen, a marine biologist, discovered a new species of coral in the Philippine seas. Her research team studied the corals unique properties and its potential impact on ocean ecosystems.' },
        { id: 'e6-3', title: 'The International Exchange', content: 'Students from Jefferson Middle School participated in a virtual exchange program with students from Japan. They learned about different cultures, languages, and educational systems.' },
        { id: 'e6-4', title: 'The Renewable Energy Project', content: 'The advanced science class designed and built a small wind turbine for their renewable energy project. They calculated efficiency rates and presented their findings to local government officials.' },
        { id: 'e6-5', title: 'The Social Justice Campaign', content: 'Sixth graders organized a campaign to raise awareness about inequality in their community. They created presentations, organized fundraisers, and worked with local organizations to make a difference.' }
      ]
    },
    Filipino: {
      '1': [
        { id: 'f1-1', title: 'Ang Pusa Ko', content: 'May pusa ako. Ang pusa ko ay malaki. Ang pusa ay itim. Mahal ko ang pusa ko. Mahal din niya ako.' },
        { id: 'f1-2', title: 'Ang Pulang Bola', content: 'Nakikita ko ang pulang bola. Malaki ang bola. Gusto ko ang bola. Ang bola ay gumugulong. Naglalaro ako sa bola.' },
        { id: 'f1-3', title: 'Ang Nanay Ko', content: 'Mahal ko ang nanay ko. Mabait ang nanay ko. Nagbibigay siya sa akin ng pagkain. Nagbabasa siya sa akin. Mahal ako ng nanay ko.' },
        { id: 'f1-4', title: 'Ang Araw', content: 'Mainit ang araw. Malaki ang araw. Dilaw ang araw. Nakikita ko ang araw. Nagbibigay ng liwanag ang araw.' },
        { id: 'f1-5', title: 'Ang Aso Ko', content: 'May aso ako. Maliit ang aso ko. Kayumanggi ang aso. Ang aso ko ay tumatakbo. Naglalaro ako sa aso ko.' }
      ],
      '2': [
        { id: 'f2-1', title: 'Ang Masayang Ibon', content: 'May masayang ibon sa puno. Magaling kumanta ang ibon. Tuwing umaga, kumakanta ang ibon para sa lahat ng hayop sa gubat.' },
        { id: 'f2-2', title: 'Ang Araw Ko sa Paaralan', content: 'Gumagising ako nang maaga para sa paaralan. Kumakain ako ng almusal kasama ang pamilya ko. Sa paaralan, natututo akong magbasa at magsulat.' },
        { id: 'f2-3', title: 'Ang Hardin', content: 'May magandang hardin ang lola ko. Nagtatanim siya ng bulaklak at gulay. Tinutulungan ko siyang magdilig ng halaman tuwing hapon.' },
        { id: 'f2-4', title: 'Ang Naligaw na Tuta', content: 'May naligaw na tuta sa parke. Nakita ng mabait na bata ang tuta at binigyan niya ito ng tubig. Tinulungan niya itong makauwi.' },
        { id: 'f2-5', title: 'Pagkakaibigan', content: 'Bago si Tom sa paaralan. Nahihiya at natatakot siya. Ngunit nakilala niya si Anna na napakabait. Naging matalik silang magkaibigan.' }
      ],
      '3': [
        { id: 'f3-1', title: 'Ang Matapang na Daga', content: 'Minsan may nakatira na matapang na daga na hindi natatakot sa malaking pusa. Isang araw, tinulungan ng daga na mailigtas ang lahat ng ibang daga.' },
        { id: 'f3-2', title: 'Ang Mahiwagang Aklatan', content: 'Natagpuan ni Sarah ang mahiwagang aklatan kung saan nakapagsasalita ang mga libro. Nagkukuwento ang mga libro ng mga kahanga-hangang lugar.' },
        { id: 'f3-3', title: 'Ang Matulunging Kapitbahay', content: 'Laging handang tumulong si Mang Garcia sa mga kapitbahay. Nang magkasakit si Aling Santos, nagdala siya ng pagkain at gamot.' },
        { id: 'f3-4', title: 'Ang Proyekto sa Paaralan', content: 'Nagtulungan si Maria at ang mga kaklase niya sa proyektong agham tungkol sa mga halaman. Natuto sila kung paano tumutubo ang mga halaman.' },
        { id: 'f3-5', title: 'Ang Pakikipagsapalaran sa Gubat', content: 'Sa kanilang camping, naglakbay ang mga bata sa kalikasan. Nakakita sila ng iba ibang hayop at natuto tungkol sa pag-aalaga ng kapaligiran.' }
      ],
      '4': [
        { id: 'f4-1', title: 'Ang Batang Imbentor', content: 'Mahilig gumawa si Alex ng mga bagong bagay mula sa mga lumang materyales. Nag-imbento siya ng espesyal na kasangkapan na makakatulong sa lola niya na maglakad.' },
        { id: 'f4-2', title: 'Ang Hardin ng Komunidad', content: 'Nagpasya ang mga estudyante na gumawa ng hardin sa kanilang barangay. Nagsipag sila sa pagtatanim ng gulay at bulaklak, at ibinahagi ang ani sa lahat.' },
        { id: 'f4-3', title: 'Ang Science Fair', content: 'Ilang linggo naghanda si Linda para sa science fair. Gumawa siya ng eksperimento tungkol sa renewable energy at ipinaliwanag kung paano gumagana ang solar panels.' },
        { id: 'f4-4', title: 'Ang Cultural Festival', content: 'Bawat taon, nag-oorganisa ang paaralan ng cultural festival kung saan ibinabahagi ng mga estudyante ang mga tradisyon ng kanilang mga pamilya.' },
        { id: 'f4-5', title: 'Ang Environmental Club', content: 'Nag-organisa ang environmental club ng cleanup drive sa local beach. Natuto ang mga estudyante tungkol sa polusyon at kung paano protektahan ang buhay-dagat.' }
      ],
      '5': [
        { id: 'f5-1', title: 'Ang Hiwaga ng Detective', content: 'Si Detective Sarah ay nag-iimbestiga ng misteryosong kaso sa local museum. May nagnakaw ng sinaunang artifact, at kailangan niyang gamitin ang kanyang kakayahan sa pag-observe.' },
        { id: 'f5-2', title: 'Ang Space Explorer', content: 'Si Captain Rodriguez ay naghahanda para sa misyon sa Mars. Nagsanay siya ng maraming taon para maging astronaut at excited siya sa pagkakatuklas ng mga bagong bagay.' },
        { id: 'f5-3', title: 'Ang Historikal na Pagkatuklas', content: 'Habang naghuhukay malapit sa kanilang paaralan, nakatuklas ang mga arkeologo ng sinaunang pottery at mga kasangkapan. Natuto ang mga estudyante tungkol sa mga taong nakatira doon.' },
        { id: 'f5-4', title: 'Ang Technology Fair', content: 'Ipinakita ng mga estudyante sa Roosevelt Elementary ang kanilang mga technological innovations sa taunang fair. Nagdemonstrate sila ng mga robot at iba pang creative solutions.' },
        { id: 'f5-5', title: 'Ang Conservation Project', content: 'Ang fifth-grade class ay nag-adopt ng local endangered species para sa kanilang conservation project. Nagsaliksik sila tungkol sa habitat, pagkain, at mga hamon ng hayop.' }
      ],
      '6': [
        { id: 'f6-1', title: 'Ang Entrepreneurial Journey', content: 'Nagpasya si Maya na labindalawang taong gulang na magsimula ng sariling maliit na negosyo na nagbebenta ng handmade jewelry. Natuto siya tungkol sa budgeting, marketing, at customer service.' },
        { id: 'f6-2', title: 'Ang Scientific Breakthrough', content: 'Si Dr. Chen, isang marine biologist, ay nakatuklas ng bagong species ng coral sa mga dagat ng Pilipinas. Sinaliksik ng kanyang team ang mga natatanging katangian ng coral.' },
        { id: 'f6-3', title: 'Ang International Exchange', content: 'Ang mga estudyante mula sa Jefferson Middle School ay lumahok sa virtual exchange program kasama ang mga estudyante mula sa Japan. Natuto sila tungkol sa iba ibang kultura.' },
        { id: 'f6-4', title: 'Ang Renewable Energy Project', content: 'Ang advanced science class ay nag-design at nagtayo ng maliit na wind turbine para sa kanilang renewable energy project. Kinalkula nila ang efficiency rates.' },
        { id: 'f6-5', title: 'Ang Social Justice Campaign', content: 'Nag-organisa ang mga sixth graders ng kampanya upang magbigay ng kamalayan tungkol sa inequality sa kanilang komunidad. Gumawa sila ng mga presentasyon at nag-organisa ng fundraisers.' }
      ]
    }
  } as const;

  const getStoriesForGrade = () => {
    if (!category || !gradeLevel) return [];
    return (stories as any)[category]?.[gradeLevel] || [];
  };

  const handleStartReading = () => {
    if (!selectedStudent || !category || !selectedStory || !gradeLevel) {
      toast({
        title: "Incomplete Setup",
        description: "Please complete all the assessment setup fields before proceeding.",
        variant: "destructive",
      });
      return;
    }

    const student = students.find(s => s.id === selectedStudent);
    const story = getStoriesForGrade().find((s: any) => s.id === selectedStory);

    if (!student || !story) {
      toast({
        title: "Error",
        description: "Student or story not found. Please check your selections.",
        variant: "destructive",
      });
      return;
    }

    // Navigate to reading assessment page with data
    navigate('/reading-assessment', {
      state: {
        student,
        story,
        gradeLevel,
        category
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-200 via-orange-300 to-orange-200 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-blue-600">Loading students...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-200 via-orange-300 to-orange-200 p-4 pb-24">
      <div className="max-w-md mx-auto">
        {/* Header with Back Button */}
        <div className="flex items-center mb-6">
          <Button
            variant="ghost"
            onClick={() => navigate('/dashboard')}
            className="p-2 text-blue-600 hover:bg-white/50 rounded-full"
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>
          <h1 className="text-2xl font-bold text-blue-600 ml-3">Start Assessment</h1>
        </div>

        <StudentSelection
          selectedStudent={selectedStudent}
          students={students}
          onStudentChange={setSelectedStudent}
        />

        <AssessmentSetup
          gradeLevel={gradeLevel}
          category={category}
          selectedStory={selectedStory}
          onCategoryChange={setCategory}
          onStoryChange={setSelectedStory}
          stories={getStoriesForGrade()}
        />

        {/* Start Assessment Button */}
        <div className="mt-8">
          <Button
            onClick={handleStartReading}
            className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white py-4 rounded-xl text-lg font-semibold shadow-lg transition-all duration-300 hover:scale-105"
            disabled={!selectedStudent || !category || !selectedStory || !gradeLevel}
          >
            Start Reading Assessment
          </Button>
        </div>
      </div>
    </div>
  );
};

export default StartAssessment;