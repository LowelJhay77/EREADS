
import React, { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Camera, Upload, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface ProfilePictureUploadProps {
  currentImage?: string;
  teacherName: string;
  onImageChange: (imageUrl: string) => void;
}

const ProfilePictureUpload: React.FC<ProfilePictureUploadProps> = ({
  currentImage,
  teacherName,
  onImageChange
}) => {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid File",
        description: "Please select an image file.",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Please select an image smaller than 5MB.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      // Convert to base64 for local storage
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        onImageChange(result);
        toast({
          title: "Profile Picture Updated",
          description: "Your profile picture has been saved.",
        });
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error uploading image:', error);
      toast({
        title: "Upload Failed",
        description: "Failed to update profile picture.",
        variant: "destructive",
      });
      setIsUploading(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="flex flex-col items-center space-y-6 p-6">
      <div className="relative group">
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/30 to-purple-500/30 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 scale-110"></div>
        <div className="relative">
          <Avatar className="w-32 h-32 shadow-2xl ring-4 ring-white/50 transition-all duration-300 hover:scale-105">
            <AvatarImage src={currentImage} alt={teacherName} />
            <AvatarFallback className="bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-700 text-2xl font-bold">
              {currentImage ? <User className="h-12 w-12" /> : getInitials(teacherName)}
            </AvatarFallback>
          </Avatar>
          <div className="absolute -bottom-2 -right-2">
            <Button
              size="sm"
              className="rounded-full w-12 h-12 p-0 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-xl ring-4 ring-white/50"
              onClick={() => document.getElementById('profile-upload')?.click()}
              disabled={isUploading}
            >
              <Camera className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>
      
      <input
        id="profile-upload"
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      
      <Button
        variant="outline"
        size="lg"
        onClick={() => document.getElementById('profile-upload')?.click()}
        disabled={isUploading}
        className="bg-gradient-to-r from-white/95 to-blue-50/90 text-blue-600 border-2 border-blue-200/50 hover:border-blue-300/60 hover:from-blue-50/90 hover:to-indigo-50/90 shadow-lg font-semibold"
      >
        <Upload className="h-5 w-5 mr-3" />
        {isUploading ? 'Uploading...' : 'Change Picture'}
      </Button>
    </div>
  );
};

export default ProfilePictureUpload;
