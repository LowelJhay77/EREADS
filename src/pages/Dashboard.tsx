import React, { useCallback, useEffect } from 'react';
import { Users, FileText, BookOpen, Download, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { exportAllData } from '@/utils/exportUtils';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import PinProtection from '@/components/PinProtection';
import WelcomeHeader from '@/components/dashboard/WelcomeHeader';
import FeatureCard from '@/components/dashboard/FeatureCard';
import BottomNavigation from '@/components/dashboard/BottomNavigation';
import OfflineIndicator from '@/components/OfflineIndicator';


import { useOffline } from '@/hooks/useOffline';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { Assessment } from '@/types';

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading, teacherName } = useAuth();
  const { isOnline } = useOffline();
  const [assessments] = useLocalStorage<Assessment[]>('assessments', []);
  const [isStudentMode, setIsStudentMode] = React.useState(false);
  const [showPinAccess, setShowPinAccess] = React.useState(false);
  const [tapCount, setTapCount] = React.useState(0);
  const [tapTimeout, setTapTimeout] = React.useState<NodeJS.Timeout | null>(null);
  const [settings, setSettings] = React.useState({
    teacherName: teacherName || 'Teacher'
  });

  // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS
  
  // Redirect to login if not authenticated and set current user ID for data isolation
  useEffect(() => {
    if (!loading && !user) {
      navigate('/');
    } else if (user?.id) {
      // Store current user ID for data isolation
      localStorage.setItem('currentUserId', user.id);
    }
  }, [user, loading, navigate]);

  // Load student mode setting and profile data
  React.useEffect(() => {
    const savedSettings = localStorage.getItem('eReadSettings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setIsStudentMode(parsed.studentMode || false);
        setSettings({
          teacherName: parsed.teacherName || teacherName || 'Teacher'
        });
      } catch (error) {
        console.error('Error loading settings:', error);
      }
    } else if (teacherName) {
      setSettings({
        teacherName
      });
    }
  }, [teacherName]);

  // Cleanup timeout effect
  React.useEffect(() => {
    return () => {
      if (tapTimeout) {
        clearTimeout(tapTimeout);
      }
    };
  }, [tapTimeout]);

  // ALL CALLBACK FUNCTIONS MUST BE DEFINED BEFORE ANY CONDITIONAL RETURNS
  const handleFeatureClick = useCallback((feature: string) => {
    console.log(`${feature} clicked`);
    
    // Check for online-only features
    if (feature === 'Start Assessment' && !isOnline) {
      toast({
        title: "Feature requires internet",
        description: "Reading assessments need an active internet connection. Please connect to the internet and try again.",
        variant: "destructive",
      });
      return;
    }
    
    switch (feature) {
      case 'Add Student':
        navigate('/add-student');
        break;
      case 'Student List':
        navigate('/student-list');
        break;
      case 'Start Assessment':
        navigate('/start-assessment');
        break;
      case 'Export to Excel':
        try {
          exportAllData(user?.id);
          toast({
            title: "Data Exported",
            description: "All student and assessment data has been exported to CSV.",
          });
        } catch (error) {
          toast({
            title: "Export Failed",
            description: error instanceof Error ? error.message : "Failed to export data",
            variant: "destructive",
          });
        }
        break;
      default:
        break;
    }
  }, [navigate, toast, isOnline]);

  const handleBottomNavigation = useCallback((section: string) => {
    switch (section) {
      case 'Home':
        // Already on dashboard
        break;
      case 'Records':
        navigate('/student-records');
        break;
      case 'Settings':
        navigate('/settings');
        break;
      default:
        break;
    }
  }, [navigate]);

  const handleLogout = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      toast({
        title: "Signed out",
        description: "You have been successfully signed out.",
      });
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
      toast({
        title: "Sign out failed",
        description: "There was an error signing you out.",
        variant: "destructive",
      });
    }
  }, [navigate, toast]);

  const handleHeaderTap = useCallback(() => {
    // Only allow hidden access in student mode
    if (!isStudentMode) return;

    setTapCount(prev => prev + 1);
    
    // Clear previous timeout
    if (tapTimeout) {
      clearTimeout(tapTimeout);
    }
    
    // Set new timeout to reset tap count
    const newTimeout = setTimeout(() => {
      setTapCount(0);
    }, 2000); // Reset after 2 seconds
    
    setTapTimeout(newTimeout);
    
    // Show PIN access after 5 taps
    if (tapCount + 1 === 5) {
      setShowPinAccess(true);
      setTapCount(0);
      if (tapTimeout) {
        clearTimeout(tapTimeout);
      }
    }
  }, [isStudentMode, tapCount, tapTimeout]);

  const handlePinUnlock = useCallback(() => {
    setShowPinAccess(false);
    navigate('/settings');
  }, [navigate]);

  // Show loading while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-orange-50 via-orange-100 to-amber-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Show PIN protection if triggered in student mode
  if (showPinAccess) {
    return <PinProtection onUnlock={handlePinUnlock} />;
  }

  // Define all feature cards with enhanced modern gradients
  const allFeatureCards = [
    {
      title: 'Add Student',
      icon: Users,
      bgColor: 'bg-gradient-to-br from-purple-500 via-purple-600 to-violet-700',
      hasPlus: true,
      isStudentFeature: true,
      requiresOnline: false
    },
    {
      title: 'Student List',
      icon: FileText,
      bgColor: 'bg-gradient-to-br from-pink-500 via-rose-600 to-red-700',
      hasPlus: false,
      isStudentFeature: false,
      requiresOnline: false
    },
    {
      title: 'Start Assessment',
      icon: BookOpen,
      bgColor: isOnline 
        ? 'bg-gradient-to-br from-cyan-400 via-sky-500 to-blue-600'
        : 'bg-gradient-to-br from-gray-400 via-gray-500 to-gray-600',
      hasPlus: false,
      isStudentFeature: true,
      requiresOnline: true,
      disabled: !isOnline
    },
    {
      title: 'Export to Excel',
      icon: Download,
      bgColor: 'bg-gradient-to-br from-green-500 via-emerald-600 to-teal-700',
      hasPlus: false,
      hasExcelLabel: true,
      isStudentFeature: false,
      requiresOnline: false
    }
  ];

  // Filter feature cards based on student mode
  const featureCards = isStudentMode 
    ? allFeatureCards.filter(card => card.isStudentFeature)
    : allFeatureCards;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-orange-100 to-amber-100 relative overflow-hidden">
      {/* Offline Indicator */}
      <OfflineIndicator />

      {/* Enhanced background decorative elements */}
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div className="absolute top-16 left-8 w-32 h-32 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-64 right-12 w-48 h-48 bg-gradient-to-br from-purple-400 to-pink-500 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        <div className="absolute bottom-48 left-16 w-40 h-40 bg-gradient-to-br from-emerald-400 to-teal-500 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
        <div className="absolute top-32 right-1/3 w-24 h-24 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '0.5s' }}></div>
      </div>

      {/* Subtle overlay pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.1),transparent_50%)] opacity-30"></div>

      {/* Main Content */}
      <div className="relative z-10 px-4 sm:px-6 pt-6 sm:pt-8 pb-24 sm:pb-28">
        <div className="max-w-lg mx-auto">
          {/* Welcome Header */}
          <WelcomeHeader 
            isStudentMode={isStudentMode}
            tapCount={tapCount}
            onHeaderTap={handleHeaderTap}
          />


          {/* Feature Cards Grid with improved responsive layout */}
          <div className="mt-8">
            {featureCards.length === 2 ? (
              // Student mode: vertical layout for 2 cards
              <div className="flex flex-col gap-4 sm:gap-6 max-w-xs mx-auto">
                {featureCards.map((card, index) => (
                  <div key={card.title} className="relative">
                    <FeatureCard
                      title={card.title}
                      icon={card.icon}
                      bgColor={card.bgColor}
                      hasPlus={card.hasPlus}
                      hasExcelLabel={card.hasExcelLabel}
                      onClick={() => handleFeatureClick(card.title)}
                      index={index}
                    />
                    {card.requiresOnline && !isOnline && (
                      <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center">
                        <div className="bg-red-500 text-white px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Offline
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              // Normal mode: responsive grid for 4 cards
              <div className="grid grid-cols-2 gap-4 sm:gap-6 max-w-sm mx-auto">
                {featureCards.map((card, index) => (
                <div key={card.title} className="relative">
                  <FeatureCard
                    title={card.title}
                    icon={card.icon}
                    bgColor={card.bgColor}
                    hasPlus={card.hasPlus}
                    hasExcelLabel={card.hasExcelLabel}
                    onClick={() => handleFeatureClick(card.title)}
                    index={index}
                  />
                  {card.requiresOnline && !isOnline && (
                    <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center">
                      <div className="bg-red-500 text-white px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Offline
                      </div>
                    </div>
                  )}
                </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Navigation - Hidden in Student Mode */}
      {!isStudentMode && (
        <BottomNavigation onNavigate={handleBottomNavigation} />
      )}
      
      {/* Debug Panel (development only) */}
    </div>
  );
};

export default Dashboard;
