import React, { useState, useEffect } from 'react';
import { Mail, Lock, User, Eye, EyeOff, CheckCircle, LogOut, Shield, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { checkPasswordStrength, isValidEmail } from '@/utils/passwordStrength';
import PasswordStrengthIndicator from '@/components/PasswordStrengthIndicator';

type AuthMode = 'login' | 'register' | 'forgot-password' | 'verify-code' | 'reset-password';

const LoginForm = () => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [passcode, setPasscode] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [emailValidation, setEmailValidation] = useState({ isValid: true, message: '' });
  const [emailConflictError, setEmailConflictError] = useState(false);
  const [showEmailSent, setShowEmailSent] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  // Don't auto-redirect - let users choose between dashboard and sign out

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      await supabase.auth.signOut();
      toast({
        title: "Logged out",
        description: "",
        duration: 1000,
      });
    } catch (error) {
      toast({
        title: "Logout failed",
        description: "An error occurred while signing out.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const passwordStrength = checkPasswordStrength(password);
  const newPasswordStrength = checkPasswordStrength(newPassword);

  const validateEmail = (emailValue: string) => {
    if (!emailValue) {
      setEmailValidation({ isValid: true, message: '' });
      return;
    }

    if (!isValidEmail(emailValue)) {
      setEmailValidation({ 
        isValid: false, 
        message: 'Please enter a valid email address' 
      });
    } else {
      setEmailValidation({ isValid: true, message: '' });
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    validateEmail(value);
    // Clear email conflict error when user changes email
    setEmailConflictError(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        toast({
          title: "Login failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        // Minimal login success notification handled by AuthContext
        navigate('/dashboard');
      }
    } catch (error: any) {
      toast({
        title: "Login failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate email
    if (!isValidEmail(email)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    console.log('Starting registration process for email:', email);

    try {
      // First, check if email already exists
      console.log('Checking if email exists...');
      const { data: emailCheckData, error: emailCheckError } = await supabase.functions.invoke('check-email-exists', {
        body: { email }
      });

      console.log('Email check response:', { emailCheckData, emailCheckError });

      if (emailCheckError) {
        console.error('Error checking email:', emailCheckError);
        toast({
          title: "Error",
          description: "Unable to verify email. Please try again.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      if (emailCheckData?.exists) {
        console.log('Email already exists, preventing signup');
        setEmailConflictError(true);
        toast({
          title: "Email already registered",
          description: "This email is already registered. Please log in instead.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      console.log('Email is available, continuing with registration...');

      // Check password strength
      if (passwordStrength.score < 3) {
        toast({
          title: "Password too weak",
          description: "Please create a stronger password to ensure account security.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Check password confirmation
      if (password !== confirmPassword) {
        toast({
          title: "Passwords don't match",
          description: "Please make sure both passwords are identical.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Validate passcode
      if (!passcode || passcode.length < 4) {
        toast({
          title: "Invalid passcode",
          description: "Passcode must be at least 4 characters long.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Proceed with signup
      console.log('Attempting signup with Supabase...');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            full_name: fullName,
            passcode: passcode,
          },
        },
      });

      console.log('Supabase signup response:', { data, error });

      if (error) {
        console.log('Registration error:', error.message, 'Code:', error.code);
        toast({
          title: "Registration failed",
          description: error.message,
          variant: "destructive",
        });
      } else if (data.user) {
        console.log('User created successfully:', data.user);
        setShowEmailSent(true);
        toast({
          title: "Account created successfully!",
          description: "Please check your email and click the confirmation link to activate your account.",
        });
      }
    } catch (error: any) {
      console.error('Unexpected error during registration:', error);
      toast({
        title: "Registration failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isValidEmail(email)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        toast({
          title: "Reset failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Reset link sent!",
          description: "Check your email for a password reset link.",
        });
        setMode('login');
        resetForm();
      }
    } catch (error: any) {
      toast({
        title: "Reset failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!resetCode || resetCode.length < 4) {
      toast({
        title: "Invalid code",
        description: "Please enter the 4-digit reset code from your email.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    
    try {
      // Verify the reset code and prepare for password reset
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: resetCode,
        type: 'recovery'
      });

      if (error) {
        toast({
          title: "Invalid code",
          description: "The reset code is invalid or has expired. Please request a new one.",
          variant: "destructive",
        });
      } else {
        setMode('reset-password');
        toast({
          title: "Code verified",
          description: "You can now set your new password.",
        });
      }
    } catch (error: any) {
      toast({
        title: "Verification failed",
        description: "An error occurred while verifying your code.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPasswordStrength.score < 3) {
      toast({
        title: "Password too weak",
        description: "Please create a stronger password to ensure account security.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      toast({
        title: "Passwords don't match",
        description: "Please make sure both passwords are identical.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        toast({
          title: "Password reset failed",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Password reset successful",
          description: "Your password has been updated. You can now sign in with your new password.",
        });
        setMode('login');
        // Clear form
        setEmail('');
        setNewPassword('');
        setConfirmNewPassword('');
        setResetCode('');
      }
    } catch (error: any) {
      toast({
        title: "Password reset failed",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setFullName('');
    setPasscode('');
    setResetCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setEmailValidation({ isValid: true, message: '' });
    setEmailConflictError(false);
  };

  // Auto-redirect if already logged in
  if (!loading && user) {
    navigate('/dashboard');
    return null;
  }

  // Show email confirmation message if email was sent
  if (showEmailSent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-md">
          <div className="bg-white/90 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/20 ring-1 ring-slate-200/50 p-8 text-center">
            <div className="mb-6">
              <CheckCircle className="mx-auto h-16 w-16 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-slate-800 mb-4">
              Check Your Email
            </h2>
            <p className="text-slate-600 mb-6">
              We've sent a confirmation link to <strong>{email}</strong>. 
              Please click the link in your email to activate your account.
            </p>
            <Button
              onClick={() => {
                setShowEmailSent(false);
                setMode('login');
                resetForm();
              }}
              className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold"
            >
              Back to Sign In
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const renderFormTitle = () => {
    switch (mode) {
      case 'login': return 'Welcome Back';
      case 'register': return 'Create Account';
      case 'forgot-password': return 'Forgot Password';
      case 'verify-code': return 'Enter Reset Code';
      case 'reset-password': return 'Set New Password';
      default: return 'Welcome';
    }
  };

  const renderFormSubtitle = () => {
    switch (mode) {
      case 'login': return 'Sign in to your dashboard';
      case 'register': return 'Join our reading assessment platform';
      case 'forgot-password': return 'Enter your email to continue';
      case 'verify-code': return 'Check your email for the reset code';
      case 'reset-password': return 'Enter your new password';
      default: return '';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex items-center justify-center px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background decorative elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-blue-400/20 to-indigo-400/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-purple-400/20 to-blue-400/20 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-indigo-400/10 to-blue-400/10 rounded-full blur-3xl"></div>
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="bg-white/90 backdrop-blur-2xl rounded-3xl shadow-2xl border border-white/20 ring-1 ring-slate-200/50 overflow-hidden">
          
          {/* Logo Section */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-8 py-10 text-center relative">
            <div className="absolute inset-0 bg-gradient-to-r from-blue-600/90 via-indigo-600/90 to-purple-600/90 backdrop-blur-sm"></div>
            <div className="relative z-10">
              <div className="inline-flex items-center justify-center space-x-1 mb-3">
                <div className="relative">
                  <span className="text-5xl font-black text-white drop-shadow-lg tracking-wider">
                    e<span className="text-yellow-300">READ</span>
                  </span>
                  <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-yellow-300 via-orange-300 to-red-300 rounded-full"></div>
                </div>
              </div>
              
              <p className="text-white/90 text-sm font-medium tracking-wide">
                Reading Assessment Platform
              </p>
              
              <div className="flex justify-center space-x-2 mt-4">
                <div className="w-2 h-2 bg-yellow-300 rounded-full animate-pulse"></div>
                <div className="w-2 h-2 bg-orange-300 rounded-full animate-pulse delay-100"></div>
                <div className="w-2 h-2 bg-red-300 rounded-full animate-pulse delay-200"></div>
              </div>
            </div>
          </div>

          {/* Form Section */}
          <div className="px-8 py-8">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-slate-800 mb-2">
                {renderFormTitle()}
              </h1>
              <p className="text-slate-600 text-sm">
                {renderFormSubtitle()}
              </p>
            </div>

            {/* Login Form */}
            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-6">
                {/* Email Input */}
                <div className="relative group">
                  <label htmlFor="email" className="block text-sm font-semibold text-slate-700 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Mail className={`h-5 w-5 transition-colors duration-200 ${
                        !emailValidation.isValid 
                          ? 'text-red-500' 
                          : 'text-slate-400 group-focus-within:text-blue-600'
                      }`} />
                    </div>
                    <Input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={handleEmailChange}
                      autoComplete="off"
                      className={`pl-12 pr-4 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white transition-all duration-200 ${
                        !emailValidation.isValid
                          ? 'border-red-300 focus:border-red-400 focus:ring-2 focus:ring-red-100'
                          : 'focus:border-blue-300 focus:ring-2 focus:ring-blue-100'
                      }`}
                      required
                    />
                  </div>
                  {!emailValidation.isValid && (
                    <p className="mt-2 text-sm text-red-600">
                      {emailValidation.message}
                    </p>
                  )}
                </div>

                {/* Password Input */}
                <div className="relative group">
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="off"
                      className="pl-12 pr-12 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      ) : (
                        <Eye className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isLoading || !emailValidation.isValid}
                    className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Signing In...' : 'Sign In → Dashboard'}
                  </Button>
                </div>

                {/* Footer Links */}
                <div className="flex flex-col space-y-3 text-center">
                  <button
                    type="button"
                    onClick={() => navigate('/email-confirmation')}
                    className="text-sm text-blue-600 hover:text-blue-700 font-medium transition-colors duration-200"
                  >
                    Forgot Password?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      resetForm();
                    }}
                    className="text-sm text-slate-600 hover:text-slate-700 transition-colors duration-200"
                  >
                    Don't have an account? <span className="text-blue-600 font-medium">Create Account</span>
                  </button>
                </div>
              </form>
            )}

            {/* Register Form */}
            {mode === 'register' && (
              <form onSubmit={handleRegister} className="space-y-6">
                {/* Full Name Input */}
                <div className="relative group">
                  <label htmlFor="fullName" className="block text-sm font-semibold text-slate-700 mb-2">
                    Full Name
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <User className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="pl-12 pr-4 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                  </div>
                </div>

                 {/* Email Input */}
                 <div className="relative group">
                   <label htmlFor="email" className="block text-sm font-semibold text-slate-700 mb-2">
                     Email Address
                   </label>
                   <div className="relative">
                     <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                       <Mail className={`h-5 w-5 transition-colors duration-200 ${
                         !emailValidation.isValid || emailConflictError
                           ? 'text-red-500' 
                           : 'text-slate-400 group-focus-within:text-blue-600'
                       }`} />
                     </div>
                      <Input
                        id="email"
                        type="email"
                        placeholder="Enter your email"
                        value={email}
                        onChange={handleEmailChange}
                        autoComplete="off"
                        className={`pl-12 pr-4 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white transition-all duration-200 ${
                          !emailValidation.isValid || emailConflictError
                            ? 'border-red-300 focus:border-red-400 focus:ring-2 focus:ring-red-100'
                            : 'focus:border-blue-300 focus:ring-2 focus:ring-blue-100'
                        }`}
                        required
                      />
                   </div>
                   {!emailValidation.isValid && (
                     <p className="mt-2 text-sm text-red-600">
                       {emailValidation.message}
                     </p>
                   )}
                   {emailConflictError && (
                     <p className="mt-2 text-sm text-red-600">
                       This email is already registered. Please log in instead.
                     </p>
                   )}
                 </div>

                {/* Password Input */}
                <div className="relative group">
                  <label htmlFor="password" className="block text-sm font-semibold text-slate-700 mb-2">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      className="pl-12 pr-12 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center"
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      ) : (
                        <Eye className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      )}
                    </button>
                  </div>
                  <PasswordStrengthIndicator 
                    strength={passwordStrength} 
                    password={password}
                  />
                </div>

                {/* Confirm Password Input */}
                <div className="relative group">
                  <label htmlFor="confirmPassword" className="block text-sm font-semibold text-slate-700 mb-2">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      placeholder="Confirm your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      className="pl-12 pr-12 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      ) : (
                        <Eye className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      )}
                    </button>
                  </div>
                  {confirmPassword && password !== confirmPassword && (
                    <p className="mt-2 text-sm text-red-600">
                      Passwords don't match
                    </p>
                  )}
                </div>

                {/* Passcode Input */}
                <div className="relative group">
                  <label htmlFor="passcode" className="block text-sm font-semibold text-slate-700 mb-2">
                    Passcode <span className="text-xs text-slate-500">(for settings access)</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Shield className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="passcode"
                      type="text"
                      placeholder="Enter a 4+ character passcode"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      className="pl-12 pr-4 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                  </div>
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                   <Button
                     type="submit"
                     disabled={isLoading || passwordStrength.score < 3 || !emailValidation.isValid || password !== confirmPassword || !passcode || passcode.length < 4 || emailConflictError}
                     className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                   >
                    {isLoading ? 'Creating Account...' : 'Create Account'}
                  </Button>
                </div>

                {/* Footer Links */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetForm();
                    }}
                    className="text-sm text-slate-600 hover:text-slate-700 transition-colors duration-200"
                  >
                    Already have an account? <span className="text-blue-600 font-medium">Back to Sign In</span>
                  </button>
                </div>
              </form>
            )}

            {/* Forgot Password Form */}
            {mode === 'forgot-password' && (
              <form onSubmit={handleForgotPassword} className="space-y-6">
                {/* Email Input */}
                <div className="relative group">
                  <label htmlFor="email" className="block text-sm font-semibold text-slate-700 mb-2">
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Mail className={`h-5 w-5 transition-colors duration-200 ${
                        !emailValidation.isValid 
                          ? 'text-red-500' 
                          : 'text-slate-400 group-focus-within:text-blue-600'
                      }`} />
                    </div>
                    <Input
                      id="email"
                      type="email"
                      placeholder="Enter your email"
                      value={email}
                      onChange={handleEmailChange}
                      autoComplete="off"
                      className={`pl-12 pr-4 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white transition-all duration-200 ${
                        !emailValidation.isValid
                          ? 'border-red-300 focus:border-red-400 focus:ring-2 focus:ring-red-100'
                          : 'focus:border-blue-300 focus:ring-2 focus:ring-blue-100'
                      }`}
                      required
                    />
                  </div>
                  {!emailValidation.isValid && (
                    <p className="mt-2 text-sm text-red-600">
                      {emailValidation.message}
                    </p>
                  )}
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isLoading || !emailValidation.isValid}
                    className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Sending Code...' : 'Send Code'}
                  </Button>
                </div>

                {/* Footer Links */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetForm();
                    }}
                    className="text-sm text-slate-600 hover:text-slate-700 transition-colors duration-200 inline-flex items-center"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {/* Verify Code Form */}
            {mode === 'verify-code' && (
              <form onSubmit={handleVerifyCode} className="space-y-6">
                {/* Reset Code Input */}
                <div className="relative group">
                  <label htmlFor="resetCode" className="block text-sm font-semibold text-slate-700 mb-2">
                    Enter Code
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Shield className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="resetCode"
                      type="text"
                      placeholder="Enter the code from your email"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="pl-12 pr-4 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                  </div>
                </div>

                 {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isLoading || !resetCode || resetCode.length < 4}
                    className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Verifying...' : 'Verify Code'}
                  </Button>
                </div>

                {/* Footer Links */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetForm();
                    }}
                    className="text-sm text-slate-600 hover:text-slate-700 transition-colors duration-200 inline-flex items-center"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {/* Reset Password Form */}
            {mode === 'reset-password' && (
              <form onSubmit={handleResetPassword} className="space-y-6">
                {/* New Password Input */}
                <div className="relative group">
                  <label htmlFor="newPassword" className="block text-sm font-semibold text-slate-700 mb-2">
                    Enter New Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      placeholder="Enter your new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="pl-12 pr-12 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      ) : (
                        <Eye className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      )}
                    </button>
                  </div>
                  <PasswordStrengthIndicator 
                    strength={newPasswordStrength} 
                    password={newPassword}
                  />
                </div>

                {/* Confirm New Password Input */}
                <div className="relative group">
                  <label htmlFor="confirmNewPassword" className="block text-sm font-semibold text-slate-700 mb-2">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-blue-600 transition-colors duration-200" />
                    </div>
                    <Input
                      id="confirmNewPassword"
                      type={showConfirmNewPassword ? "text" : "password"}
                      placeholder="Confirm your new password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="pl-12 pr-12 py-3 h-12 bg-slate-50/80 border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 font-medium focus:bg-white focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all duration-200"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                      className="absolute inset-y-0 right-0 pr-4 flex items-center"
                    >
                      {showConfirmNewPassword ? (
                        <EyeOff className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      ) : (
                        <Eye className="h-5 w-5 text-slate-400 hover:text-blue-600 transition-colors duration-200" />
                      )}
                    </button>
                  </div>
                  {confirmNewPassword && newPassword !== confirmNewPassword && (
                    <p className="mt-2 text-sm text-red-600">
                      Passwords don't match
                    </p>
                  )}
                </div>

                {/* Submit Button */}
                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isLoading || newPasswordStrength.score < 3 || newPassword !== confirmNewPassword}
                    className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl shadow-lg hover:shadow-xl font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Resetting Password...' : 'Reset Password'}
                  </Button>
                </div>

                {/* Footer Links */}
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      resetForm();
                    }}
                    className="text-sm text-slate-600 hover:text-slate-700 transition-colors duration-200 inline-flex items-center"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Login
                  </button>
                </div>
              </form>
            )}

            {/* Security Notice */}
            <div className="mt-8 pt-6 border-t border-slate-200/60">
              <p className="text-xs text-slate-500 text-center leading-relaxed">
                🔒 Your data is encrypted and secure. We never share your information with third parties.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;