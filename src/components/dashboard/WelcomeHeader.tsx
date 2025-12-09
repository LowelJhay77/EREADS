
import React from 'react';

interface WelcomeHeaderProps {
  isStudentMode: boolean;
  tapCount: number;
  onHeaderTap: () => void;
}

const WelcomeHeader = ({ isStudentMode, tapCount, onHeaderTap }: WelcomeHeaderProps) => {
  return (
    <div className="text-center mb-10">
      <div 
        onClick={onHeaderTap}
        className={`${isStudentMode ? 'cursor-pointer select-none' : ''} transition-all duration-500 hover:scale-[1.02] active:scale-[0.98]`}
      >
        <div className="bg-gradient-to-br from-white/40 via-white/30 to-blue-50/40 backdrop-blur-xl rounded-3xl p-6 lg:p-8 shadow-2xl border border-white/40 ring-1 ring-blue-100/50 hover:shadow-3xl transition-all duration-500">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-600/10 via-purple-600/5 to-indigo-600/10 rounded-2xl blur-xl"></div>
            <div className="relative text-center">
              <h1 className="text-2xl lg:text-3xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent mb-3 tracking-tight">
                Welcome to E-Read
              </h1>
              <p className="text-blue-600/80 text-base lg:text-lg font-medium tracking-wide">
                {isStudentMode ? 'Student Reading Assessment' : 'Reading Assessment Dashboard'}
              </p>
            </div>
          </div>
        </div>
      </div>
      {isStudentMode && (
        <div className="mt-6 animate-fade-in">
          <div className="bg-gradient-to-r from-blue-50/90 via-indigo-50/90 to-purple-50/90 backdrop-blur-xl rounded-2xl p-4 border border-blue-200/60 shadow-lg ring-1 ring-blue-100/30">
            <div className="text-blue-700 font-semibold flex items-center justify-center gap-3">
              <div className="relative">
                <div className="w-3 h-3 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-pulse shadow-lg"></div>
                <div className="absolute inset-0 w-3 h-3 bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full animate-ping opacity-30"></div>
              </div>
              <span className="text-base">Student Mode Active</span>
            </div>
            {tapCount > 0 && (
              <div className="mt-3 text-sm text-blue-500/80 animate-fade-in font-medium">
                <div className="bg-white/60 backdrop-blur-sm rounded-xl px-4 py-2 inline-block shadow-sm">
                  Tap {5 - tapCount} more times for teacher access
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default WelcomeHeader;
