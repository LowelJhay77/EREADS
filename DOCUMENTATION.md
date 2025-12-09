# E-Read Mobile App - Production Documentation

## Overview
E-Read is a mobile reading assessment application built with React Native and Expo, designed for Philippine educational standards (Phil-IRI). The app enables teachers to assess student reading proficiency through audio recording and AI-powered analysis.

## Quick Start
See `docs/QUICK_START.md` for setup instructions.

## Technology Stack
- **Frontend**: React Native, Expo
- **Backend**: Supabase (PostgreSQL, Authentication, Storage)
- **AI Services**: Azure Speech Services, OpenAI
- **Testing**: Jest, Property-Based Testing

## Key Features

### 1. Authentication & User Management
- Secure email/password authentication
- Email confirmation flow
- Password reset wizard (4-step process)
- Profile management with picture upload
- Role-based access (Admin, Teacher)

### 2. Student Management
- CRUD operations for student records
- Structured name fields (first, middle, last, suffix)
- Grade and section tracking
- Soft delete with trash/restore functionality
- CSV export capabilities

### 3. Reading Assessment
- Audio recording of student reading
- Azure Speech Services for pronunciation analysis
- Phil-IRI standard compliance
- Real-time accuracy calculation
- Comprehension question tracking
- Manual word status editing
- Assessment results with detailed metrics

### 4. Performance & Optimization
- Request coordination and debouncing
- Data caching with size limits
- Lazy image loading
- Memory monitoring
- Retry logic with exponential backoff
- Network connectivity handling

### 5. Security
- Passcode protection for settings
- Session persistence and token refresh
- Secure API interceptors
- Error sanitization for user-facing messages

## Database Schema
See `supabase/migrations/` for complete schema definitions.

### Core Tables
- `profiles` - User profiles and settings
- `students` - Student records
- `stories` - Reading passages
- `assessments` - Assessment records and results
- `system_logs` - Application logging

## API Structure
- `authApi.ts` - Authentication operations
- `studentApi.ts` - Student CRUD operations
- `assessmentApi.ts` - Assessment management
- `settingsApi.ts` - User settings and profile
- `storiesApi.ts` - Reading content management
- `adminApi.ts` - Administrative functions

## Testing
The app includes comprehensive test coverage:
- Unit tests for individual components
- Property-based tests for universal behaviors
- Integration tests for complete workflows
- See `apps/mobile/src/__tests__/` for test files

## Environment Variables
Required environment variables (see `.env.example`):
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- Azure Speech Services credentials
- OpenAI API key

## Deployment
1. Configure environment variables
2. Run database migrations
3. Deploy Supabase edge functions
4. Build mobile app with Expo
5. Test on target devices

## Support
For setup and configuration details, see:
- `docs/QUICK_START.md`
- `docs/SUPABASE_SETUP_GUIDE.md`
- `docs/CHANGE_LOG.md`

## License
[Your License Here]
