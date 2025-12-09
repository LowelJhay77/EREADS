
import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface FeatureCardProps {
  title: string;
  icon: LucideIcon;
  bgColor: string;
  hasPlus?: boolean;
  hasExcelLabel?: boolean;
  onClick: () => void;
  index: number;
}

const FeatureCard = ({ 
  title, 
  icon: Icon, 
  bgColor, 
  hasPlus, 
  hasExcelLabel, 
  onClick, 
  index 
}: FeatureCardProps) => {
  return (
    <div 
      className="text-center group"
      style={{
        animationDelay: `${index * 150}ms`
      }}
    >
      <div className="transform transition-all duration-500 hover:scale-110 hover:-translate-y-3 active:scale-95">
        <Button
          onClick={onClick}
          className={`w-28 h-28 sm:w-32 sm:h-32 lg:w-36 lg:h-36 rounded-2xl sm:rounded-3xl ${bgColor} shadow-2xl border-3 border-white/30 backdrop-blur-sm p-0 transition-all duration-500 hover:shadow-3xl group-hover:shadow-3xl text-white relative overflow-hidden`}
          style={{
            background: bgColor.includes('purple') ? 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 50%, #6d28d9 100%)' :
                       bgColor.includes('pink') ? 'linear-gradient(135deg, #ec4899 0%, #db2777 50%, #be185d 100%)' :
                       bgColor.includes('cyan') ? 'linear-gradient(135deg, #22d3ee 0%, #06b6d4 50%, #0891b2 100%)' :
                       bgColor.includes('green') ? 'linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)' : undefined,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(255, 255, 255, 0.2)'
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/10 rounded-3xl"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/10 via-transparent to-transparent rounded-3xl"></div>
          
          <div className="relative flex flex-col items-center justify-center h-full">
            {hasExcelLabel ? (
              <div className="flex flex-col items-center space-y-3">
                <div className="bg-gradient-to-r from-white/95 to-gray-50/95 backdrop-blur-sm rounded-xl px-4 py-2 shadow-xl border border-white/50 ring-1 ring-green-200/30">
                  <span className="bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent text-sm font-bold tracking-wider">EXCEL</span>
                </div>
                <Icon className="h-7 w-7 sm:h-8 sm:w-8 lg:h-10 lg:w-10 text-white drop-shadow-lg filter" />
              </div>
            ) : (
              <div className="relative">
                <div className="relative">
                  <Icon className="h-8 w-8 sm:h-10 sm:w-10 lg:h-12 lg:w-12 text-white mb-2 drop-shadow-2xl filter transition-transform duration-300 group-hover:scale-110" />
                </div>
                {hasPlus && (
                  <div className="absolute -top-3 -right-3 w-9 h-9 lg:w-10 lg:h-10 bg-gradient-to-br from-white/95 to-gray-100/95 rounded-full flex items-center justify-center shadow-2xl border-2 border-white/60 ring-2 ring-green-200/50 backdrop-blur-sm">
                    <div className="w-5 h-5 lg:w-6 lg:h-6 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center shadow-lg">
                      <div className="w-2.5 h-0.5 bg-white rounded-full"></div>
                      <div className="w-0.5 h-2.5 bg-white rounded-full absolute"></div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Button>
      </div>
      <div className="mt-3 sm:mt-5 bg-gradient-to-r from-white/95 via-white/90 to-blue-50/90 backdrop-blur-xl rounded-xl sm:rounded-2xl px-3 sm:px-5 py-2 sm:py-4 shadow-xl border border-white/60 transition-all duration-500 group-hover:shadow-2xl group-hover:-translate-y-1 ring-1 ring-blue-100/40">
        <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 bg-clip-text text-transparent text-xs sm:text-sm lg:text-base font-bold tracking-wide">
          {title}
        </span>
      </div>
    </div>
  );
};

export default FeatureCard;
