
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, Lock } from 'lucide-react';

interface PinProtectionProps {
  onUnlock: () => void;
}

const PinProtection: React.FC<PinProtectionProps> = ({ onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);

  const correctPin = '1234'; // In a real app, this would be stored securely

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (pin === correctPin) {
      onUnlock();
    } else {
      setError('Incorrect PIN. Please try again.');
      setAttempts(prev => prev + 1);
      setPin('');
      
      if (attempts >= 2) {
        setError('Too many attempts. Please wait before trying again.');
        setTimeout(() => {
          setAttempts(0);
          setError('');
        }, 5000);
      }
    }
  };

  const handlePinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 4);
    setPin(value);
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-100 via-purple-50 to-blue-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-purple-400/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-indigo-400/20 to-blue-400/20 rounded-full blur-3xl"></div>
      </div>
      
      <Card className="w-full max-w-md relative z-10 shadow-2xl bg-gradient-to-br from-white/95 via-white/90 to-blue-50/80 backdrop-blur-2xl border-0 ring-1 ring-white/30">
        <CardHeader className="text-center pb-8">
          <div className="mx-auto mb-6 relative group">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-500/20 to-indigo-500/20 rounded-full blur-xl opacity-75 group-hover:opacity-100 transition-opacity duration-300"></div>
            <div className="relative w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-xl">
              <Shield className="h-10 w-10 text-white drop-shadow-lg" />
            </div>
          </div>
          <CardTitle className="text-3xl font-bold bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent mb-3">
            Settings Access
          </CardTitle>
          <CardDescription className="text-lg text-gray-600 font-medium">
            Enter your 4-digit PIN to access teacher settings
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-3">
              <div className="relative group">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-2xl blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500"></div>
                <Input
                  type="password"
                  placeholder="Enter 4-digit PIN"
                  value={pin}
                  onChange={handlePinChange}
                  maxLength={4}
                  className="relative h-16 text-center text-3xl tracking-[1rem] font-bold bg-gradient-to-r from-white/95 to-gray-50/90 backdrop-blur-xl border-0 rounded-2xl shadow-lg ring-2 ring-indigo-100/50 focus:ring-indigo-300/60 transition-all duration-300"
                  disabled={attempts >= 3}
                />
              </div>
              {error && (
                <div className="bg-gradient-to-r from-red-50 to-pink-50 border border-red-200/50 rounded-xl p-4 backdrop-blur-sm">
                  <p className="text-sm text-red-700 text-center font-medium">{error}</p>
                </div>
              )}
            </div>
            <Button 
              type="submit" 
              className="w-full h-16 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white font-bold text-lg rounded-2xl shadow-xl"
              disabled={pin.length !== 4 || attempts >= 3}
            >
              <Lock className="h-5 w-5 mr-3" />
              Access Settings
            </Button>
          </form>
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/50 rounded-xl p-4 backdrop-blur-sm">
            <p className="text-xs text-amber-700 text-center font-medium">
              Default PIN: 1234 (Change this in production)
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PinProtection;
