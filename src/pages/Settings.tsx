
import React, { useEffect } from 'react';
import { ArrowLeft, User, Volume2, BookOpen, BarChart3, Save, Shield, Eye, EyeOff, ChevronDown, Wifi, WifiOff, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import PasscodeVerification from '@/components/PasscodeVerification';
import PasscodeSettings from '@/components/PasscodeSettings';
import ProfilePictureUpload from '@/components/ProfilePictureUpload';
import GradeAnalytics from '@/components/GradeAnalytics';

const Settings = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isUnlocked, setIsUnlocked] = React.useState(false);
  const [hasPasscode, setHasPasscode] = React.useState<boolean | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [openSections, setOpenSections] = React.useState({
    profile: false,
    appPreferences: false,
    analytics: false
  });
  const [settings, setSettings] = React.useState({
    teacherName: 'Rodriguez',
    schoolName: 'Pasonanca National High School',
    profilePicture: '',
    autoSave: true,
    soundEnabled: true,
    studentMode: false,
    offlineMode: false
  });

  React.useEffect(() => {
    // Load settings from localStorage
    const savedSettings = localStorage.getItem('eReadSettings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings(prev => ({ ...prev, ...parsed }));
      } catch (error) {
        console.error('Error loading settings:', error);
      }
    }

    // Check if user has a passcode set and migrate from sign-up metadata if needed
    const checkPasscodeExists = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
          navigate('/');
          return;
        }

        // First try to get the teacher record
        const { data: teacher, error } = await supabase
          .from('teachers')
          .select('passcode_hash')
          .eq('id', user.id)
          .maybeSingle();

        if (error) {
          console.error('Error checking passcode:', error);
          // If user has passcode in metadata from sign-up, create teacher record
          if (user.user_metadata?.passcode) {
            await createTeacherRecord(user);
          } else {
            // No passcode exists anywhere - user must have registered without passcode
            setHasPasscode(false);
          }
        } else if (!teacher) {
          // No teacher record exists, create one with passcode from metadata if available
          await createTeacherRecord(user);
        } else if (!teacher.passcode_hash && user.user_metadata?.passcode) {
          // Teacher exists but no passcode hash, migrate from metadata
          await migratePasscodeFromMetadata(user);
        } else {
          // Teacher record exists with passcode hash
          setHasPasscode(!!teacher.passcode_hash);
        }
      } catch (error) {
        console.error('Error:', error);
        setHasPasscode(false);
      } finally {
        setIsLoading(false);
      }
    };


    const createTeacherRecord = async (user: any) => {
      try {
        const passcodeToHash = user.user_metadata?.passcode;
        let hashedPasscode = null;
        
        if (passcodeToHash) {
          // Hash the passcode from sign-up metadata
          const encoder = new TextEncoder();
          const data = encoder.encode(passcodeToHash);
          const hashBuffer = await crypto.subtle.digest('SHA-256', data);
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          hashedPasscode = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        }

        const { error: insertError } = await supabase
          .from('teachers')
          .insert({
            id: user.id,
            name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Teacher',
            email: user.email,
            password_hash: 'confirmed_via_email',
            passcode_hash: hashedPasscode
          });

        if (insertError) {
          // Handle duplicate key error gracefully
          if (insertError.code === '23505') {
            console.log('Teacher record already exists, checking passcode status');
            setHasPasscode(!!hashedPasscode);
          } else {
            console.error('Error creating teacher record:', insertError);
            setHasPasscode(false);
          }
        } else {
          console.log('Teacher record created successfully');
          setHasPasscode(!!hashedPasscode);
        }
      } catch (error) {
        console.error('Error creating teacher record:', error);
        setHasPasscode(false);
      }
    };

    const migratePasscodeFromMetadata = async (user: any) => {
      try {
        const passcodeToHash = user.user_metadata?.passcode;
        
        if (passcodeToHash) {
          // Hash the passcode from sign-up metadata
          const encoder = new TextEncoder();
          const data = encoder.encode(passcodeToHash);
          const hashBuffer = await crypto.subtle.digest('SHA-256', data);
          const hashArray = Array.from(new Uint8Array(hashBuffer));
          const hashedPasscode = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

          const { error: updateError } = await supabase
            .from('teachers')
            .update({ passcode_hash: hashedPasscode })
            .eq('id', user.id);

          if (updateError) {
            console.error('Error updating teacher passcode:', updateError);
            setHasPasscode(false);
          } else {
            console.log('Passcode migrated successfully from sign-up metadata');
            setHasPasscode(true);
          }
        } else {
          setHasPasscode(false);
        }
      } catch (error) {
        console.error('Error migrating passcode:', error);
        setHasPasscode(false);
      }
    };

    checkPasscodeExists();
  }, [navigate]);

  // Redirect to login if no passcode exists
  useEffect(() => {
    if (hasPasscode === false) {
      navigate('/');
    }
  }, [hasPasscode, navigate]);

  const handleSaveSettings = () => {
    localStorage.setItem('eReadSettings', JSON.stringify(settings));
    toast({
      title: "Saved",
      description: "",
      duration: 1000,
    });
    // Navigate back to dashboard after saving
    setTimeout(() => {
      navigate('/dashboard');
    }, 1000); // Small delay to show the toast
  };

  const toggleSection = (section: keyof typeof openSections) => {
    setOpenSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };


  // Show loading while checking passcode status
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-slate-600">Loading...</div>
      </div>
    );
  }


  if (hasPasscode === false) {
    return null;
  }

  // If not unlocked, show passcode verification
  if (!isUnlocked) {
    return <PasscodeVerification onVerified={() => setIsUnlocked(true)} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-200 via-orange-300 to-orange-200">
      <div className="p-4 pb-20">
        {/* Header */}
        <div className="flex items-center mb-6">
          <Button
            onClick={() => navigate('/dashboard')}
            variant="ghost"
            size="icon"
            className="mr-3"
          >
            <ArrowLeft className="h-5 w-5 text-blue-600" />
          </Button>
          <h1 className="text-2xl font-bold text-blue-600">Settings</h1>
          <div className="ml-auto">
            <Shield className="h-5 w-5 text-green-600" />
          </div>
        </div>

        <div className="max-w-2xl mx-auto space-y-4">
          {/* Profile Settings */}
          <Card>
            <Collapsible open={openSections.profile} onOpenChange={() => toggleSection('profile')}>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <User className="h-5 w-5 mr-2 text-blue-600" />
                      <CardTitle className="text-blue-600">Profile Settings</CardTitle>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-blue-600 transition-transform ${openSections.profile ? 'rotate-180' : ''}`} />
                  </div>
                  <CardDescription>
                    Configure your teacher profile information
                  </CardDescription>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="space-y-6">
                  <div className="flex flex-col items-center">
                    <ProfilePictureUpload
                      currentImage={settings.profilePicture}
                      teacherName={settings.teacherName}
                      onImageChange={(imageUrl) => 
                        setSettings({ ...settings, profilePicture: imageUrl })
                      }
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="teacherName">Teacher's Name</Label>
                    <Input
                      id="teacherName"
                      value={settings.teacherName}
                      onChange={(e) => setSettings({ ...settings, teacherName: e.target.value })}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="schoolName">School Name</Label>
                    <Input
                      id="schoolName"
                      value={settings.schoolName}
                      disabled
                      className="bg-gray-100 cursor-not-allowed"
                    />
                    <p className="text-xs text-gray-500">School name is set by administrator and cannot be changed</p>
                  </div>
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>


          {/* App Preferences */}
          <Card>
            <Collapsible open={openSections.appPreferences} onOpenChange={() => toggleSection('appPreferences')}>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <Volume2 className="h-5 w-5 mr-2 text-blue-600" />
                      <CardTitle className="text-blue-600">App Preferences</CardTitle>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-blue-600 transition-transform ${openSections.appPreferences ? 'rotate-180' : ''}`} />
                  </div>
                  <CardDescription>
                    Configure app behavior and interface
                  </CardDescription>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Auto-save Data</Label>
                      <div className="text-sm text-gray-500">
                        Automatically save student progress
                      </div>
                    </div>
                    <Switch
                      checked={settings.autoSave}
                      onCheckedChange={(checked) => setSettings({ ...settings, autoSave: checked })}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Sound Effects</Label>
                      <div className="text-sm text-gray-500">
                        Enable audio feedback during assessments
                      </div>
                    </div>
                    <Switch
                      checked={settings.soundEnabled}
                      onCheckedChange={(checked) => setSettings({ ...settings, soundEnabled: checked })}
                    />
                  </div>
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>

          {/* Passcode Settings */}
          <PasscodeSettings />

          {/* Grade Performance Analytics */}
          <Card>
            <Collapsible open={openSections.analytics} onOpenChange={() => toggleSection('analytics')}>
              <CollapsibleTrigger asChild>
                <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <BarChart3 className="h-5 w-5 mr-2 text-blue-600" />
                      <CardTitle className="text-blue-600">Grade Performance Analytics</CardTitle>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-blue-600 transition-transform ${openSections.analytics ? 'rotate-180' : ''}`} />
                  </div>
                  <CardDescription>
                    View performance statistics by grade level
                  </CardDescription>
                </CardHeader>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <CardContent>
                  <GradeAnalytics />
                </CardContent>
              </CollapsibleContent>
            </Collapsible>
          </Card>

          {/* Save Button */}
          <Button
            onClick={handleSaveSettings}
            className="w-full bg-blue-600 hover:bg-blue-700"
          >
            <Save className="h-4 w-4 mr-2" />
            Save Settings
          </Button>

          {/* Sign Out Button */}
          <Button
            onClick={async () => {
              try {
                await supabase.auth.signOut();
                toast({
                  title: "Signed out",
                  description: "",
                  duration: 1000,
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
            }}
            className="w-full bg-red-600 hover:bg-red-700"
          >
            <Lock className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>

    </div>
  );
};

export default Settings;
