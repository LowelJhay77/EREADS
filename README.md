# ERead - Philippine Reading Assessment Platform

A comprehensive mobile application designed to assess and improve reading proficiency among Filipino students using AI-powered speech analysis and Philippine IRI (Informal Reading Inventory) standards.

## The Idea

ERead addresses a critical need in Philippine education: **objective, standardized reading assessment**. Traditional reading assessments are time-consuming, subjective, and difficult to scale. ERead leverages AI technology to provide:

- **Instant Assessment**: Students read aloud, AI analyzes pronunciation and fluency in real-time
- **Objective Scoring**: Automated word-by-word analysis eliminates subjective bias
- **Philippine Standards**: Aligned with Phil-IRI (Philippine Informal Reading Inventory) benchmarks
- **Teacher Empowerment**: Manual override allows teachers to correct AI errors
- **Data-Driven Insights**: Track student progress with detailed metrics and historical data

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Mobile App (React Native + Expo)         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Teacher UI  │  │  Assessment  │  │   Student    │      │
│  │  Dashboard   │  │    Flow      │  │  Management  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│                    Supabase Backend                          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ PostgreSQL   │  │     Auth     │  │   Storage    │      │
│  │   Database   │  │   (RLS)      │  │  (Pictures)  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│  ┌──────────────────────────────────────────────────┐      │
│  │         Edge Functions (Serverless)               │      │
│  │  - analyze-speech: Azure Speech API integration  │      │
│  │  - send-otp: Email verification                  │      │
│  │  - reset-password: Password recovery             │      │
│  └──────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│              Azure Cognitive Services                        │
│  ┌──────────────────────────────────────────────────┐      │
│  │  Speech-to-Text + Pronunciation Assessment       │      │
│  │  - Word-level accuracy scoring                   │      │
│  │  - Phoneme-level analysis                        │      │
│  │  - Fluency metrics (WPM, pauses)                 │      │
│  └──────────────────────────────────────────────────┘      │
└─────────────────────────────────────────────────────────────┘
```

## Complete User Flow: From Login to Logout

This section walks through the entire teacher experience from opening the app to logging out, showing every screen and interaction.

### 1. Login & Registration Flow

```
App Launch → Login Screen → [New User? Sign Up] → Email Confirmation → Login → Dashboard
                    ↓
            [Existing User? Sign In] → Dashboard
                    ↓
            [Forgot Password?] → 4-Step Password Reset Wizard
```

**Login Screen:**
- Teacher enters email and password
- Option to toggle between Sign In and Create Account modes
- "Forgot Password?" link for password recovery
- Password strength indicator shown during sign-up
- Real-time form validation with error messages

**Sign Up Process:**
- Enter: First Name, Last Name, Middle Initial (optional), Email, Password, Confirm Password, 4-digit Passcode
- School name pre-filled (Pasonanca Elementary School)
- Password must be medium or strong strength
- Creates account and sends email confirmation
- Redirects to Email Confirmation screen

**Email Confirmation:**
- User receives confirmation email
- Clicks link to verify email address
- Returns to app and logs in with credentials

**Forgot Password Wizard (4 Steps):**
1. **Step 1**: Enter email address
2. **Step 2**: Enter OTP code sent to email
3. **Step 3**: Enter new password (with strength indicator)
4. **Step 4**: Success confirmation, return to login

**Key Files:**
- `src/screens/LoginScreen.tsx`
- `src/screens/EmailConfirmationScreen.tsx`
- `src/screens/ForgotPasswordStep1Screen.tsx` through `ForgotPasswordStep4Screen.tsx`

---

### 2. Teacher Dashboard (Home Screen)

```
┌─────────────────────────────────────────┐
│  E-Read              [⚙️] [Profile 👤]  │
├─────────────────────────────────────────┤
│  Welcome to E-Read Reading Assessment   │
│  Dashboard                              │
│  Teacher Name • School Name             │
│                                         │
│  Quick Actions                          │
│  ┌──────────┐  ┌──────────┐           │
│  │    ➕    │  │   👨‍🎓    │           │
│  │   Add    │  │ Student  │           │
│  │ Students │  │  List    │           │
│  └──────────┘  └──────────┘           │
│  ┌──────────┐  ┌──────────┐           │
│  │    📖    │  │    📊    │           │
│  │  Start   │  │  Export  │           │
│  │Assessment│  │ Records  │           │
│  └──────────┘  └──────────┘           │
└─────────────────────────────────────────┘
```

**Dashboard Features:**
- **Header**: App title, Settings gear icon, Profile dropdown
- **Welcome Section**: Personalized greeting with teacher name and school
- **Quick Action Cards**:
  - **Add Students**: Navigate to student registration form
  - **Student List**: View all students with count (e.g., "View all students (25)")
  - **Start Assessment**: Begin reading assessment for a student
  - **Export and Records**: View assessment history and export data

**Profile Dropdown (Top Right):**
- Shows teacher name, email, role, and profile picture
- Options:
  - View Profile
  - Settings
  - Logout

**Settings Gear Icon:**
- Opens Settings Access screen (requires passcode if enabled)

**Key Files:**
- `src/screens/TeacherDashboardScreen.tsx`
- `src/components/ProfileDropdown.tsx`
- `src/components/CardGrid.tsx`

---

### 3. Student Management Flow

#### 3.1 Add Student Screen

```
Dashboard → Add Students → Fill Form → Save → Student List
```

**Form Fields:**
- First Name (required)
- Middle Initial (optional, 1 letter)
- Last Name (required)
- Suffix (optional: Jr., Sr., III, IV)
- Grade Level (dropdown from preferences)
- Section (dropdown from preferences, filtered by grade)
- Age (number)
- Sex (Male/Female dropdown)

**Validation:**
- Real-time validation with error messages
- Grade and section must be configured in Preferences first
- All required fields must be filled
- Age must be reasonable (5-18)

**After Saving:**
- Student appears in Student List with "Not Done" status
- Success message displayed
- Can immediately add another student or return to dashboard

**Key Files:**
- `src/screens/AddStudentScreen.tsx`
- `src/components/StudentForm.tsx`
- `src/utils/validation.ts`

#### 3.2 Student List Screen

```
Dashboard → Student List → [View/Edit/Delete/Start Assessment]
```

**Features:**
- Search bar to filter students by name
- List shows: Name, Grade-Section, Age, Sex, "Done" badge
- Each student row has action buttons:
  - **View Details**: See full student information
  - **Edit**: Modify student information
  - **Delete**: Move to trash (soft delete)
  - **Start Assessment**: Begin reading test (if not done)
- Pull-to-refresh to reload data
- Shows student count at top

**Student Row Display:**
```
┌─────────────────────────────────────────┐
│ Juan Dela Cruz Jr.          [✓ Done]   │
│ Grade 3-A • 9 years • Male             │
│ [View] [Edit] [Delete] [Assess]        │
└─────────────────────────────────────────┘
```

**Key Files:**
- `src/screens/StudentListScreen.tsx`
- `src/components/StudentRow.tsx`

#### 3.3 Edit Student Screen

```
Student List → Edit → Modify Fields → Save → Student List
```

- Same form as Add Student, pre-filled with existing data
- Can update all fields except student ID
- Validation same as Add Student
- Changes saved immediately to database

**Key Files:**
- `src/screens/EditStudentScreen.tsx`

#### 3.4 Student Detail Screen

```
Student List → View Details → [View Assessments/Edit/Delete]
```

**Shows:**
- Complete student information
- Assessment history for this student
- Options to edit or delete student
- Link to view all assessments for this student

**Key Files:**
- `src/screens/StudentDetailScreen.tsx`

---

### 4. Reading Assessment Flow (Core Feature)

#### 4.1 Start Assessment Screen

```
Dashboard/Student List → Start Assessment → Select Student → Select Story → Begin Recording
```

**Step 1: Select Student**
- Dropdown list of all students
- Shows only students without "Done" status
- Search/filter functionality

**Step 2: Select Reading Story**
- Stories filtered by student's grade level
- Shows story title and preview
- Stories aligned with Phil-IRI standards

**Validation:**
- Cannot assess student who already has "Done" status
- Must select both student and story
- Story must match appropriate grade level

**Key Files:**
- `src/screens/StartAssessmentScreen.tsx`

#### 4.2 Assessment Screen (Recording)

```
Start Assessment → Recording Screen → [Start/Stop/Reset] → Submit for Analysis
```

**Recording Interface:**
```
┌─────────────────────────────────────────┐
│  Student: Juan Dela Cruz Jr.           │
│  Story: "Ang Puno ng Mangga"           │
├─────────────────────────────────────────┤
│  [Story Text Displayed Here]           │
│                                         │
│  Recording: 00:45                      │
│  ┌─────────────────────────────────┐  │
│  │         [🎤 Recording...]        │  │
│  └─────────────────────────────────┘  │
│                                         │
│  [⏹️ Stop]  [🔄 Reset]  [✓ Submit]    │
└─────────────────────────────────────────┘
```

**Controls:**
- **Start Recording**: Begin audio capture
- **Stop Recording**: End audio capture
- **Reset**: Clear recording and start over
- **Submit**: Upload audio for AI analysis

**Key Files:**
- `src/screens/AssessmentScreen.tsx`
- `src/components/RecordingControls.tsx`

#### 4.3 Assessment Results Screen

```
Assessment → AI Analysis → Results Display → [Manual Override] → Save
```

**Results Display:**
```
┌─────────────────────────────────────────┐
│  Assessment Results                     │
│  Student: Juan Dela Cruz Jr.           │
├─────────────────────────────────────────┤
│  Reading Accuracy: 87%                  │
│  Words Per Minute: 45 WPM              │
│  Proficiency: Instructional            │
│  Comprehension: 80%                    │
├─────────────────────────────────────────┤
│  Word-by-Word Analysis:                │
│  [Edit Mode: OFF] [Toggle Edit]        │
│                                         │
│  Ang puno ng mangga ay                 │
│  [✓]  [✓]  [✓]  [✗]   [✓]            │
│  mataas at malaki. Maraming            │
│  [○]    [✓]  [✓]     [✓]              │
│                                         │
│  Legend:                               │
│  [✓] Correct  [✗] Mispronounced  [○] Omitted │
├─────────────────────────────────────────┤
│  [Save Assessment]                     │
└─────────────────────────────────────────┘
```

**Features:**
- **Color-Coded Words**:
  - Green: Correctly pronounced
  - Red: Mispronounced
  - Blue: Omitted/not spoken
- **Metrics**:
  - Reading Accuracy percentage
  - Words Per Minute (WPM)
  - Proficiency Level (Independent/Instructional/Frustration)
  - Comprehension Score (if questions answered)
- **Manual Override Mode**:
  - Toggle "Edit Mode" ON
  - Click any word to cycle status: Correct → Mispronounced → Omitted → Correct
  - Accuracy recalculates in real-time
  - Changes marked with `manually_edited` flag
- **Save Assessment**:
  - Saves results to database
  - Marks student as "Done"
  - Returns to dashboard

**Key Files:**
- `src/screens/AssessmentResultsScreen.tsx`
- `src/utils/assessmentHelpers.ts`
- `src/utils/calculations.ts`
- `supabase/functions/analyze-speech/index.ts`

---

### 5. Records & Export Flow

```
Dashboard → Export and Records → [View/Sort/Filter/Export/Delete]
```

**Records Screen Features:**
- **View All Assessments**: Complete history across all students
- **Filter Options**:
  - By student name
  - By date range
  - By grade level
  - By proficiency level
- **Sort Options**:
  - By date (newest/oldest)
  - By accuracy (highest/lowest)
  - By WPM (fastest/slowest)
- **Export to CSV**:
  - Select assessments to export
  - Generates CSV file with all metrics
  - Includes: Student name, date, accuracy, WPM, proficiency, word analysis
- **Delete Assessments**:
  - Soft delete (moves to trash)
  - If last assessment for student, removes "Done" status
  - Can restore from trash within 30 days

**Assessment Record Display:**
```
┌─────────────────────────────────────────┐
│ Juan Dela Cruz Jr. • Grade 3-A         │
│ Dec 9, 2024 • 2:30 PM                  │
│ Accuracy: 87% • WPM: 45                │
│ Proficiency: Instructional             │
│ [View Details] [Delete]                │
└─────────────────────────────────────────┘
```

**Key Files:**
- `src/screens/RecordsScreen.tsx`
- `src/utils/csvExport.ts`
- `src/api/assessmentApi.ts`

---

### 6. Settings & Profile Flow

#### 6.1 Settings Access (Passcode Protection)

```
Dashboard → Settings Gear → [Enter Passcode] → Settings Menu
```

**Passcode Screen:**
- If passcode is enabled, requires 4-digit PIN
- 3 attempts before lockout
- Can bypass if passcode not set

**Key Files:**
- `src/screens/SettingsAccessScreen.tsx`

#### 6.2 Settings Menu

```
Settings Access → Settings Menu → [Profile/Preferences/Manage Stories/Analytics/Change Passcode/Trash]
```

**Settings Options:**
- **Profile**: Edit personal information and profile picture
- **Preferences**: Configure grade levels and sections
- **Manage Stories**: Add/edit/delete reading passages
- **Analytics**: View usage statistics and Azure costs
- **Change Passcode**: Update 4-digit PIN
- **Trash**: View and restore deleted items

**Key Files:**
- `src/screens/SettingsScreen.tsx`

#### 6.3 Profile Screen

```
Settings → Profile → [Edit Info/Change Picture] → Save
```

**Profile Fields:**
- Email (read-only)
- First Name
- Last Name
- Middle Initial
- School Name
- Profile Picture

**Profile Picture Upload:**
- Click "Change Picture" button
- Select image from device
- Shows upload progress (0-100%)
- Displays success/error states
- Offline detection prevents upload attempts
- Previous picture maintained if upload fails

**Upload States:**
```
Idle:      [Profile Picture] [Change Picture]
Uploading: [🔄 45%] [Uploading...]
Success:   [✓] [Upload Complete]
Error:     [✗] [Try Again]
Offline:   [Profile Picture] [Offline - No Internet]
```

**Key Files:**
- `src/screens/ProfileScreen.tsx`
- `src/api/settingsApi.ts`

#### 6.4 Preferences Screen

```
Settings → Preferences → Configure Grades/Sections → Save
```

**Configuration:**
- Add grade levels (1-6)
- For each grade, add sections (A, B, C, etc.)
- These populate dropdowns in Add Student form
- Must configure before adding students

**Example:**
```
Grade 1: Sections A, B, C
Grade 2: Sections A, B
Grade 3: Sections A, B, C, D
```

**Key Files:**
- `src/screens/PreferencesScreen.tsx`

#### 6.5 Trash Screen

```
Settings → Trash → [View Deleted Items] → [Restore/Permanent Delete]
```

**Features:**
- View all soft-deleted students and assessments
- Items retained for 30 days
- Can restore items within retention period
- Auto-purge after 30 days
- Permanent delete option

**Key Files:**
- `src/screens/TrashScreen.tsx`
- `src/api/trashService.ts`
- `src/utils/autoPurgeService.ts`

---

### 7. Logout Flow

```
Dashboard → Profile Dropdown → Logout → Confirmation → Login Screen
```

**Logout Process:**
- Click profile dropdown in top-right
- Select "Logout" option
- Confirmation dialog: "Are you sure you want to logout?"
- On confirm:
  - Clears session tokens
  - Clears cached data
  - Returns to Login Screen
- Session automatically expires after inactivity

**Session Management:**
- Tokens auto-refresh before expiration
- Offline sessions preserved
- Network errors handled gracefully
- Session restored on app restart if valid

**Key Files:**
- `src/contexts/AuthContext.tsx`
- `src/utils/sessionManager.ts`
- `src/components/ProfileDropdown.tsx`

---

## Navigation Summary

**Main Navigation Paths:**
```
Login Screen
    ↓
Teacher Dashboard (Home)
    ├→ Add Student → Student List
    ├→ Student List → [View/Edit/Delete/Assess]
    ├→ Start Assessment → Recording → Results → Save
    ├→ Export and Records → [View/Sort/Export/Delete]
    ├→ Settings (via gear icon)
    │   ├→ Profile
    │   ├→ Preferences
    │   ├→ Manage Stories
    │   ├→ Analytics
    │   ├→ Change Passcode
    │   └→ Trash
    └→ Profile Dropdown → Logout
```

**Key Navigation Files:**
- `src/navigation/index.tsx` - Root navigator
- `src/navigation/AuthNavigator.tsx` - Auth flow
- `src/navigation/TeacherStack.tsx` - Main app navigation
- `src/types/navigation.ts` - Navigation types

## Technology Stack

### Frontend (Mobile App)
- **React Native** (0.81.5) - Cross-platform mobile framework
- **Expo** (54.0.25) - Development platform & tooling
- **TypeScript** - Type-safe development
- **React Navigation** - Screen navigation
- **Expo AV** - Audio recording
- **AsyncStorage** - Local data persistence

### Backend (Supabase)
- **PostgreSQL** - Relational database
- **Row Level Security** - Data access control
- **Edge Functions** - Serverless API endpoints
- **Supabase Auth** - User authentication
- **Supabase Storage** - File storage (profile pictures)
- **Real-time Subscriptions** - Live data updates

### AI & Speech Processing
- **Azure Cognitive Services** - Speech-to-text & pronunciation assessment
- **Azure Speech SDK** - Phoneme-level analysis
- **Custom Algorithms** - WPM calculation, accuracy scoring

### Testing
- **Jest** - Unit testing framework
- **React Native Testing Library** - Component testing
- **Fast-check** - Property-based testing
- **Integration Tests** - End-to-end flow testing

## Database Schema

### Core Tables

**profiles** - Teacher accounts
```sql
id (UUID, PK)
email (VARCHAR)
full_name (VARCHAR)
avatar_url (VARCHAR)
created_at (TIMESTAMP)
```

**students** - Student records
```sql
id (UUID, PK)
student_id (VARCHAR)
first_name (VARCHAR)
middle_initial (VARCHAR(1))
last_name (VARCHAR)
suffix (VARCHAR(10))  -- Jr., Sr., III
grade_level (VARCHAR)
section (VARCHAR)
age (INTEGER)
sex (VARCHAR)  -- Male/Female
has_completed_assessment (BOOLEAN)
teacher_id (UUID, FK → profiles)
is_deleted (BOOLEAN)  -- Soft delete flag
deleted_at (TIMESTAMP)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

**stories** - Reading passages
```sql
id (UUID, PK)
title (VARCHAR)
content (TEXT)
grade_level (VARCHAR)
language (VARCHAR)
created_at (TIMESTAMP)
```

**assessments** - Assessment results
```sql
id (UUID, PK)
student_id (UUID, FK → students)
story_id (UUID, FK → stories)
audio_url (VARCHAR)
transcribed_text (TEXT)
reference_text (TEXT)
accuracy (NUMERIC)
words_per_minute (NUMERIC)
word_analysis (JSONB)  -- Detailed word-by-word results
manually_edited (BOOLEAN)
proficiency_level (VARCHAR)
comprehension_score (NUMERIC)
comprehension_answers (JSONB)
is_deleted (BOOLEAN)
deleted_at (TIMESTAMP)
created_at (TIMESTAMP)
```

**preferences** - Teacher settings
```sql
id (UUID, PK)
teacher_id (UUID, FK → profiles)
grade_sections (JSONB)  -- [{"grade":"1","sections":["A","B"]}]
passcode (VARCHAR)
created_at (TIMESTAMP)
updated_at (TIMESTAMP)
```

**azure_usage_tracking** - Cost monitoring
```sql
id (UUID, PK)
teacher_id (UUID, FK → profiles)
assessment_id (UUID, FK → assessments)
audio_duration_seconds (NUMERIC)
characters_processed (INTEGER)
estimated_cost_usd (NUMERIC)
created_at (TIMESTAMP)
```

## Key Features

### 1. One-and-Done Assessment Logic
- Students can only complete one assessment
- "Done" badge prevents duplicate assessments
- Deleting last assessment removes "Done" status
- Ensures data integrity and prevents gaming the system

### 2. Manual Override System
- Teachers can correct AI errors
- Word-by-word status editing
- Real-time accuracy recalculation
- Preserves original AI analysis for comparison

### 3. Grade-Specific Scoring
- Different thresholds for each grade level
- Aligned with Philippine IRI standards
- Automatic proficiency level determination
- Comprehension integration

### 4. Offline Resilience
- Network status monitoring
- Offline indicator for connectivity issues
- Retry logic with exponential backoff
- Session preservation during network failures

### 5. Performance Optimization
- Data caching with TTL
- Debounced search
- Lazy image loading
- Request coordination to prevent duplicates
- Memory monitoring

### 6. Comprehensive Testing
- Unit tests for business logic
- Property-based tests for edge cases
- Integration tests for complete flows
- 100+ test files covering critical paths

## Setup & Installation

### Prerequisites
- Node.js 18+
- npm or yarn
- Expo CLI
- Supabase account
- Azure Cognitive Services account

### Installation Steps

1. **Clone Repository**
```bash
git clone <repository-url>
cd apps/mobile
```

2. **Install Dependencies**
```bash
npm install
```

3. **Configure Environment**
Create `.env` file:
```env
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key
AZURE_SPEECH_KEY=your_azure_speech_key
AZURE_SPEECH_REGION=your_azure_region
```

4. **Run Database Migrations**
```bash
# Apply all migrations in supabase/migrations/
# Use Supabase CLI or dashboard
```

5. **Start Development Server**
```bash
npm start
```

6. **Run on Device**
- iOS: `npm run ios`
- Android: `npm run android`
- Scan QR code with Expo Go app

### Testing
```bash
npm test                    # Run all tests
npm test -- --watch        # Watch mode
npm test -- --coverage     # Coverage report
```

## Project Structure

```
apps/mobile/
├── src/
│   ├── api/              # Supabase API layer
│   │   ├── authApi.ts
│   │   ├── studentApi.ts
│   │   ├── assessmentApi.ts
│   │   └── settingsApi.ts
│   ├── components/       # Reusable UI components
│   │   ├── StudentForm.tsx
│   │   ├── RecordingControls.tsx
│   │   └── OfflineIndicator.tsx
│   ├── constants/        # App configuration
│   │   ├── philIRIStandards.ts
│   │   ├── scoringThresholds.ts
│   │   └── philippineStandards.ts
│   ├── contexts/         # React contexts
│   │   └── AuthContext.tsx
│   ├── hooks/            # Custom React hooks
│   │   ├── useNetworkStatus.ts
│   │   ├── useDataCache.ts
│   │   └── useDebounce.ts
│   ├── navigation/       # Navigation configuration
│   │   ├── index.tsx
│   │   ├── AuthNavigator.tsx
│   │   └── TeacherStack.tsx
│   ├── screens/          # Screen components
│   │   ├── LoginScreen.tsx
│   │   ├── TeacherDashboardScreen.tsx
│   │   ├── StudentListScreen.tsx
│   │   ├── StartAssessmentScreen.tsx
│   │   ├── AssessmentScreen.tsx
│   │   ├── AssessmentResultsScreen.tsx
│   │   └── RecordsScreen.tsx
│   ├── types/            # TypeScript definitions
│   │   ├── student.ts
│   │   ├── assessment.ts
│   │   └── navigation.ts
│   └── utils/            # Utility functions
│       ├── assessmentHelpers.ts
│       ├── calculations.ts
│       ├── validation.ts
│       ├── csvExport.ts
│       └── sessionManager.ts
├── supabase/
│   ├── functions/        # Edge functions
│   │   └── analyze-speech/
│   └── migrations/       # Database migrations
├── __tests__/            # Test files
├── App.tsx               # Root component
└── package.json
```

## Contributing

When contributing to ERead:

1. **Follow TypeScript best practices**
2. **Write tests for new features**
3. **Update documentation**
4. **Test on both iOS and Android**
5. **Follow existing code patterns**
6. **Use meaningful commit messages**

## License

[Add your license here]

## Support

For issues, questions, or contributions:
- Create an issue in the repository
- Contact the development team
- Review DOCUMENTATION.md for detailed guides

---

**Built with ❤️ for Philippine Education**
