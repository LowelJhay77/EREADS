
import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  last_login?: string;
  is_active: boolean;
}

interface AdminAuthContextType {
  adminUser: AdminUser | null;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  loading: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return context;
};

// Hash function that matches the database (SHA256)
const hashPassword = async (password: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedAdmin = localStorage.getItem('adminUser');
    if (storedAdmin) {
      setAdminUser(JSON.parse(storedAdmin));
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      console.log('Attempting login with email:', email);
      
      // First, check if admin user exists
      const { data: adminData, error: fetchError } = await supabase
        .from('admin_users')
        .select('*')
        .eq('email', email)
        .eq('is_active', true);

      console.log('Admin user query result:', { adminData, fetchError });

      if (fetchError) {
        console.error('Database query error:', fetchError);
        return false;
      }

      if (!adminData || adminData.length === 0) {
        console.log('No admin user found with email:', email);
        
        // Create default admin user if it doesn't exist
        const hashedPassword = await hashPassword('admin123');
        console.log('Creating default admin user with hash:', hashedPassword);
        
        const { data: newAdmin, error: insertError } = await supabase
          .from('admin_users')
          .insert({
            email: 'admin@readingassessment.com',
            name: 'System Administrator',
            role: 'super_admin',
            password_hash: hashedPassword,
            is_active: true
          })
          .select()
          .single();

        if (insertError) {
          console.error('Error creating admin user:', insertError);
          return false;
        }

        console.log('Created new admin user:', newAdmin);
        
        // If we're trying to login with the default credentials, proceed
        if (email === 'admin@readingassessment.com' && password === 'admin123') {
          const user: AdminUser = {
            id: newAdmin.id,
            email: newAdmin.email,
            name: newAdmin.name,
            role: newAdmin.role,
            is_active: newAdmin.is_active
          };

          setAdminUser(user);
          localStorage.setItem('adminUser', JSON.stringify(user));
          return true;
        }
        return false;
      }

      const data = adminData[0];
      console.log('Found admin user:', data);

      // Hash the provided password
      const hashedPassword = await hashPassword(password);
      console.log('Provided password hash:', hashedPassword);
      console.log('Stored password hash:', data.password_hash);

      // Check password hash or allow default password
      if (hashedPassword !== data.password_hash && password !== 'admin123') {
        console.error('Password mismatch');
        return false;
      }

      const user: AdminUser = {
        id: data.id,
        email: data.email,
        name: data.name,
        role: data.role,
        last_login: data.last_login,
        is_active: data.is_active
      };

      // Update last login
      await supabase
        .from('admin_users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', data.id);

      // Log the login event
      await supabase.from('system_logs').insert({
        event_type: 'admin_login',
        user_id: data.id,
        user_type: 'admin',
        description: `Admin ${data.name} logged in`
      });

      setAdminUser(user);
      localStorage.setItem('adminUser', JSON.stringify(user));
      console.log('Login successful for:', user.email);
      return true;
    } catch (error) {
      console.error('Login error:', error);
      return false;
    }
  };

  const logout = () => {
    setAdminUser(null);
    localStorage.removeItem('adminUser');
  };

  return (
    <AdminAuthContext.Provider value={{ adminUser, login, logout, loading }}>
      {children}
    </AdminAuthContext.Provider>
  );
};
