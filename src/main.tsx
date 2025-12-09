import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Import console commands for RxDB debugging in development
import './utils/consoleCommands';

createRoot(document.getElementById("root")!).render(<App />);
