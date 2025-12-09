
import React from 'react';
import { Home, FileCheck, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BottomNavigationProps {
  onNavigate: (section: string) => void;
}

const BottomNavigation = ({ onNavigate }: BottomNavigationProps) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-white/98 via-white/95 to-white/90 backdrop-blur-2xl shadow-2xl border-t border-white/60 z-50 ring-1 ring-gray-200/30">
      <div className="absolute inset-0 bg-gradient-to-r from-blue-50/30 via-white/20 to-purple-50/30"></div>
      <div className="relative flex justify-around items-center py-5 px-4">
        <Button
          onClick={() => onNavigate('Home')}
          variant="ghost"
          className="flex flex-col items-center space-y-2 text-blue-600 hover:text-blue-700 hover:bg-gradient-to-br hover:from-blue-50/80 hover:to-indigo-50/80 rounded-2xl p-4 transition-all duration-300 group"
        >
          <div className="relative">
            <div className="absolute inset-0 bg-blue-600/20 rounded-full blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <Home className="h-6 w-6 relative z-10 transition-transform duration-300 group-hover:scale-110" />
            <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-2 h-2 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full shadow-lg"></div>
          </div>
          <span className="text-xs font-semibold tracking-wide">Home</span>
        </Button>
        
        <Button
          onClick={() => onNavigate('Records')}
          variant="ghost"
          className="flex flex-col items-center space-y-2 text-gray-500 hover:text-blue-600 hover:bg-gradient-to-br hover:from-blue-50/80 hover:to-indigo-50/80 rounded-2xl p-4 transition-all duration-300 group"
        >
          <div className="relative">
            <div className="absolute inset-0 bg-blue-600/20 rounded-full blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <FileCheck className="h-6 w-6 relative z-10 transition-transform duration-300 group-hover:scale-110" />
          </div>
          <span className="text-xs font-semibold tracking-wide">Records</span>
        </Button>
        
        <Button
          onClick={() => onNavigate('Settings')}
          variant="ghost"
          className="flex flex-col items-center space-y-2 text-gray-500 hover:text-blue-600 hover:bg-gradient-to-br hover:from-blue-50/80 hover:to-indigo-50/80 rounded-2xl p-4 transition-all duration-300 group"
        >
          <div className="relative">
            <div className="absolute inset-0 bg-blue-600/20 rounded-full blur-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <Settings className="h-6 w-6 relative z-10 transition-transform duration-300 group-hover:scale-110" />
          </div>
          <span className="text-xs font-semibold tracking-wide">Settings</span>
        </Button>
      </div>
    </div>
  );
};

export default BottomNavigation;
