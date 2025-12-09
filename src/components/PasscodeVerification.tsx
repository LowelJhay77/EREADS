import React, { useState } from 'react';
import { Shield, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

interface PasscodeVerificationProps {
  onVerified: () => void;
}

const PasscodeVerification = ({ onVerified }: PasscodeVerificationProps) => {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const hashPasscode = (code: string) => {
    // This should match the server-side hashing
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
      .then(hashBuffer => {
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      });
  };

  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!passcode) {
      toast({
        title: "Passcode required",
        description: "Please enter your passcode to access settings.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        toast({
          title: "Authentication required",
          description: "Please log in to access settings.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      console.log('Verifying passcode for user:', user.id);

      // Hash the entered passcode
      const hashedPasscode = await hashPasscode(passcode);
      console.log('Hashed entered passcode:', hashedPasscode);

      // Verify passcode against database
      const { data: teacher, error } = await supabase
        .from('teachers')
        .select('passcode_hash')
        .eq('id', user.id)
        .maybeSingle(); // Use maybeSingle instead of single

      if (error) {
        console.error('Database error:', error);
        toast({
          title: "Verification failed",
          description: "Unable to verify passcode. Please try again.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (!teacher) {
        console.log('No teacher record found');
        toast({
          title: "No account found",
          description: "Teacher account not found. Please contact support.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (!teacher.passcode_hash) {
        console.log('No passcode hash found in database');
        toast({
          title: "No passcode set",
          description: "You haven't set a passcode yet. Please contact support.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      console.log('Stored passcode hash:', teacher.passcode_hash);
      console.log('Passcode match:', teacher.passcode_hash === hashedPasscode);

      if (teacher.passcode_hash === hashedPasscode) {
        toast({
          title: "Access granted",
          description: "Passcode verified successfully.",
        });
        onVerified();
      } else {
        toast({
          title: "Incorrect passcode",
          description: "The passcode you entered is incorrect. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Verification error:', error);
      toast({
        title: "Verification failed",
        description: "An error occurred while verifying your passcode.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setPasscode('');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="bg-white/90 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/20 ring-1 ring-slate-200/50 p-8 text-center relative">
          {/* Back Button */}
          <button
            onClick={() => navigate('/dashboard')}
            className="absolute top-4 left-4 p-2 rounded-full hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="h-5 w-5 text-slate-600" />
          </button>
          
          <div className="mb-6">
            <Shield className="mx-auto h-16 w-16 text-blue-600" />
          </div>
          
          <h2 className="text-2xl font-bold text-slate-800 mb-2">
            Settings Access
          </h2>
          <p className="text-slate-600 mb-6">
            Enter your passcode to access settings
          </p>

          <form onSubmit={handleVerifyPasscode} className="space-y-4">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Lock className="h-5 w-5 text-slate-400" />
              </div>
              <Input
                type={showPasscode ? 'text' : 'password'}
                placeholder="Enter your passcode"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="pl-12 pr-12 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white transition-all duration-200"
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowPasscode(!showPasscode)}
                className="absolute inset-y-0 right-0 pr-4 flex items-center"
                disabled={isLoading}
              >
                {showPasscode ? (
                  <EyeOff className="h-5 w-5 text-slate-400 hover:text-slate-600" />
                ) : (
                  <Eye className="h-5 w-5 text-slate-400 hover:text-slate-600" />
                )}
              </button>
            </div>

            <Button
              type="submit"
              disabled={isLoading || !passcode}
              className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold"
            >
              {isLoading ? 'Verifying...' : 'Verify Passcode'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PasscodeVerification;