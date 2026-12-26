import './utils/gasFetchShim';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Prevent any sub-app or helper from changing the browser URL bar during navigation/operations
try {
  window.history.pushState = () => {};
  window.history.replaceState = () => {};
} catch {
  // ignore if history API is restricted
}

createRoot(document.getElementById('root')!).render(<App />);
