import React, { useState } from 'react';
import { Key, Eye, EyeOff, Save, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const PasscodeSettings = () => {
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showCurrentPasscode, setShowCurrentPasscode] = useState(false);
  const [showNewPasscode, setShowNewPasscode] = useState(false);
  const [showConfirmPasscode, setShowConfirmPasscode] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  const hashPasscode = (code: string) => {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))
      .then(hashBuffer => {
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      });
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPasscode || !newPasscode || !confirmPasscode) {
      toast({
        title: "All fields required",
        description: "Please fill in all passcode fields.",
        variant: "destructive",
      });
      return;
    }

    if (newPasscode !== confirmPasscode) {
      toast({
        title: "Passcodes don't match",
        description: "New passcode and confirmation must match.",
        variant: "destructive",
      });
      return;
    }

    if (newPasscode.length < 4) {
      toast({
        title: "Passcode too short",
        description: "Passcode must be at least 4 characters long.",
        variant: "destructive",
      });
      return;
    }

    if (currentPasscode === newPasscode) {
      toast({
        title: "Same passcode",
        description: "New passcode must be different from current passcode.",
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
          description: "Please log in to change your passcode.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Hash the current passcode to verify
      const hashedCurrentPasscode = await hashPasscode(currentPasscode);

      // Verify current passcode
      const { data: teacher, error: fetchError } = await supabase
        .from('teachers')
        .select('passcode_hash')
        .eq('id', user.id)
        .single();

      if (fetchError) {
        toast({
          title: "Verification failed",
          description: "Unable to verify current passcode.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (teacher.passcode_hash !== hashedCurrentPasscode) {
        toast({
          title: "Incorrect current passcode",
          description: "The current passcode you entered is incorrect.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Hash the new passcode
      const hashedNewPasscode = await hashPasscode(newPasscode);

      // Update passcode in database
      const { error: updateError } = await supabase
        .from('teachers')
        .update({ passcode_hash: hashedNewPasscode })
        .eq('id', user.id);

      if (updateError) {
        toast({
          title: "Update failed",
          description: "Failed to update passcode. Please try again.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Passcode updated",
          description: "Your passcode has been successfully changed.",
        });
        
        // Clear form
        setCurrentPasscode('');
        setNewPasscode('');
        setConfirmPasscode('');
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-gray-50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <Key className="h-5 w-5 mr-2 text-blue-600" />
                <CardTitle className="text-blue-600">Change Passcode</CardTitle>
              </div>
              <ChevronDown className={`h-4 w-4 text-blue-600 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </div>
            <CardDescription>
              Update your passcode for settings access
            </CardDescription>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent>
            <form onSubmit={handleChangePasscode} className="space-y-4">
              {/* Current Passcode */}
              <div className="space-y-2">
                <Label htmlFor="currentPasscode">Current Passcode</Label>
                <div className="relative">
                  <Input
                    id="currentPasscode"
                    type={showCurrentPasscode ? 'text' : 'password'}
                    placeholder="Enter current passcode"
                    value={currentPasscode}
                    onChange={(e) => setCurrentPasscode(e.target.value)}
                    disabled={isLoading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPasscode(!showCurrentPasscode)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    disabled={isLoading}
                  >
                    {showCurrentPasscode ? (
                      <EyeOff className="h-4 w-4 text-slate-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                </div>
              </div>

              {/* New Passcode */}
              <div className="space-y-2">
                <Label htmlFor="newPasscode">New Passcode</Label>
                <div className="relative">
                  <Input
                    id="newPasscode"
                    type={showNewPasscode ? 'text' : 'password'}
                    placeholder="Enter new passcode"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    disabled={isLoading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPasscode(!showNewPasscode)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    disabled={isLoading}
                  >
                    {showNewPasscode ? (
                      <EyeOff className="h-4 w-4 text-slate-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm New Passcode */}
              <div className="space-y-2">
                <Label htmlFor="confirmPasscode">Confirm New Passcode</Label>
                <div className="relative">
                  <Input
                    id="confirmPasscode"
                    type={showConfirmPasscode ? 'text' : 'password'}
                    placeholder="Confirm new passcode"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    disabled={isLoading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPasscode(!showConfirmPasscode)}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center"
                    disabled={isLoading}
                  >
                    {showConfirmPasscode ? (
                      <EyeOff className="h-4 w-4 text-slate-400" />
                    ) : (
                      <Eye className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={isLoading || !currentPasscode || !newPasscode || !confirmPasscode}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                <Save className="h-4 w-4 mr-2" />
                {isLoading ? 'Updating...' : 'Update Passcode'}
              </Button>
            </form>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
};

export default PasscodeSettings;