import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { Resend } from "npm:resend@2.0.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendOTPRequest {
  email: string;
  otp: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { 
      status: 405, 
      headers: corsHeaders 
    });
  }

  try {
    console.log('Send OTP function called');
    
    const { email, otp }: SendOTPRequest = await req.json();
    console.log('Request data:', { email: email ? 'provided' : 'missing', otp: otp ? 'provided' : 'missing' });

    if (!email || !otp) {
      console.log('Missing email or OTP');
      return new Response(
        JSON.stringify({ error: 'Email and OTP are required' }),
        { 
          status: 400, 
          headers: { 'Content-Type': 'application/json', ...corsHeaders } 
        }
      );
    }

    // Check environment variables
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const resendApiKey = Deno.env.get('RESEND_API_KEY');

    console.log('Environment check:', {
      supabaseUrl: supabaseUrl ? 'set' : 'missing',
      supabaseServiceKey: supabaseServiceKey ? 'set' : 'missing',
      resendApiKey: resendApiKey ? 'set' : 'missing'
    });

    if (!supabaseUrl || !supabaseServiceKey || !resendApiKey) {
      console.error('Missing required environment variables');
      return new Response(
        JSON.stringify({ error: 'Server configuration error' }),
        { 
          status: 500, 
          headers: { 'Content-Type': 'application/json', ...corsHeaders } 
        }
      );
    }

    // Initialize Supabase client
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    console.log('Supabase client initialized');

    // Check if user exists
    console.log('Checking if user exists...');
    const { data: users, error: listError } = await supabase.auth.admin.listUsers();
    
    if (listError) {
      console.error('Error listing users:', listError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify user' }),
        { 
          status: 500, 
          headers: { 'Content-Type': 'application/json', ...corsHeaders } 
        }
      );
    }

    const userExists = users.users.find(user => user.email === email);
    console.log('User exists check:', userExists ? 'found' : 'not found');

    if (!userExists) {
      return new Response(
        JSON.stringify({ error: 'No account found with this email address' }),
        { 
          status: 404, 
          headers: { 'Content-Type': 'application/json', ...corsHeaders } 
        }
      );
    }

    // Clean up expired codes for this email
    console.log('Cleaning up old codes...');
    const { error: deleteError } = await supabase
      .from('password_reset_codes')
      .delete()
      .eq('email', email);

    if (deleteError) {
      console.error('Error deleting old codes:', deleteError);
    }

    // Store OTP in database
    console.log('Storing OTP in database...');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    const { error: insertError } = await supabase
      .from('password_reset_codes')
      .insert({
        email,
        code: otp,
        expires_at: expiresAt.toISOString(),
        used: false
      });

    if (insertError) {
      console.error('Error storing OTP code:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to generate reset code' }),
        { 
          status: 500, 
          headers: { 'Content-Type': 'application/json', ...corsHeaders } 
        }
      );
    }

    console.log('OTP stored successfully');

    // Initialize Resend
    console.log('Initializing Resend...');
    const resend = new Resend(resendApiKey);

    // Send OTP email
    console.log('Sending OTP email...');
    const emailResponse = await resend.emails.send({
      from: 'eREAD Support <noreply@resend.dev>',
      to: [email],
      subject: 'Password Reset Code - eREAD',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #2563eb; text-align: center;">eREAD</h1>
          <h2>Password Reset Code</h2>
          <p>Hello,</p>
          <p>You requested to reset your password for your eREAD account. Please use the verification code below:</p>
          <div style="background-color: #f3f4f6; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
            <h1 style="color: #1f2937; font-size: 32px; letter-spacing: 8px; margin: 0;">${otp}</h1>
          </div>
          <p><strong>This code will expire in 10 minutes.</strong></p>
          <p>If you didn't request this password reset, please ignore this email or contact support if you have concerns.</p>
          <p>Best regards,<br>The eREAD Team</p>
        </div>
      `,
    });

    console.log('Email response:', emailResponse);

    // Check if email sending failed
    if (emailResponse.error) {
      console.error('Resend email error:', emailResponse.error);
      return new Response(
        JSON.stringify({ error: 'Failed to send email: ' + emailResponse.error.message }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    console.log('OTP sent successfully');

    return new Response(
      JSON.stringify({ success: true, message: 'OTP sent successfully' }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );

  } catch (error: any) {
    console.error('Error in send-otp function:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to send OTP: ' + error.message }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

serve(handler);