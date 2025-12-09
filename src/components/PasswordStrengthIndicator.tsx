
import React from 'react';
import { PasswordStrength } from '@/utils/passwordStrength';

interface PasswordStrengthIndicatorProps {
  strength: PasswordStrength;
  password: string;
}

const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({ 
  strength, 
  password 
}) => {
  if (!password) return null;

  return (
    <div className="mt-2 space-y-2">
      {/* Strength bar */}
      <div className="flex space-x-1">
        {[...Array(4)].map((_, index) => (
          <div
            key={index}
            className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
              index < strength.score
                ? strength.score <= 2
                  ? 'bg-red-500'
                  : strength.score <= 3
                  ? 'bg-yellow-500'
                  : 'bg-green-500'
                : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {/* Strength label and feedback */}
      <div className="flex items-center justify-between">
        <span className={`text-sm font-medium ${strength.color}`}>
          {strength.label}
        </span>
      </div>

      {/* Feedback text */}
      {strength.score < 4 && (
        <p className="text-xs text-slate-600 mt-1">
          {strength.feedback}
        </p>
      )}
    </div>
  );
};

export default PasswordStrengthIndicator;
