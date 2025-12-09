import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  teacherName: string | null;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  teacherName: null,
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [teacherName, setTeacherName] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event, session);
        
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);

        // Handle email confirmation and teacher data
        if (event === 'SIGNED_IN' && session?.user) {
          // Check if teacher record exists, if not it will be created by the trigger
          setTimeout(async () => {
            try {
              const { data: teacherData } = await supabase
                .from('teachers')
                .select('name')
                .eq('id', session.user.id)
                .single();

              if (teacherData?.name) {
                const displayName = `MR/MS. ${teacherData.name}`;
                setTeacherName(displayName);
                
                // Save teacher name to localStorage for offline access
                const existingSettings = localStorage.getItem('eReadSettings');
                const settings = existingSettings ? JSON.parse(existingSettings) : {};
                settings.teacherName = displayName;
                settings.schoolName = 'Pasonanca National High School';
                settings.teacherId = session.user.id;
                localStorage.setItem('eReadSettings', JSON.stringify(settings));
              }
            } catch (error) {
              console.log('Teacher record not yet available:', error);
              // For offline mode, try to get name from localStorage
              const savedSettings = localStorage.getItem('eReadSettings');
              if (savedSettings) {
                try {
                  const settings = JSON.parse(savedSettings);
                  if (settings.teacherName && settings.teacherId === session.user.id) {
                    setTeacherName(settings.teacherName);
                  }
                } catch (e) {
                  console.error('Error parsing saved settings:', e);
                }
              }
            }
          }, 1000); // Give the trigger time to create the record
        }

        // Show minimal welcome notification on successful login/signup confirmation
        if (event === 'SIGNED_IN') {
          toast({
            title: "Logged in",
            description: "",
            duration: 1000,
          });
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [toast]);

  const value = {
    user,
    session,
    loading,
    teacherName,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};