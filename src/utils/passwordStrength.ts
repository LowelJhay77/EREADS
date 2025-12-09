
export interface PasswordStrength {
  score: number; // 0-4
  feedback: string;
  color: string;
  label: string;
}

export const checkPasswordStrength = (password: string): PasswordStrength => {
  let score = 0;
  const feedback: string[] = [];

  // Length check
  if (password.length >= 8) {
    score++;
  } else {
    feedback.push("at least 8 characters");
  }

  // Lowercase check
  if (/[a-z]/.test(password)) {
    score++;
  } else {
    feedback.push("a lowercase letter");
  }

  // Uppercase check
  if (/[A-Z]/.test(password)) {
    score++;
  } else {
    feedback.push("an uppercase letter");
  }

  // Number check
  if (/\d/.test(password)) {
    score++;
  } else {
    feedback.push("a number");
  }

  // Special character check
  if (/[^\w\s]/.test(password)) {
    score++;
  } else {
    feedback.push("a special character");
  }

  let color = "";
  let label = "";

  if (score <= 2) {
    color = "text-red-600";
    label = "Weak";
  } else if (score <= 3) {
    color = "text-yellow-600";
    label = "Medium";
  } else {
    color = "text-green-600";
    label = "Strong";
  }

  const feedbackText = feedback.length > 0 
    ? `Password needs: ${feedback.join(", ")}`
    : "Password meets all requirements";

  return {
    score,
    feedback: feedbackText,
    color,
    label
  };
};

export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};
