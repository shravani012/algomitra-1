import 'regenerator-runtime/runtime';
import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'react-feather';
import logoBlack from "./assets/black.png";
import logoWhite from "./assets/white.png";
import ChatAssistant from './components/ChatAssistant';
import './App.css';
import { Routes, Route } from 'react-router-dom';
import './index.css';
import ProblemListPage from './components/ProblemListPage';
import ProblemPage from './components/ProblemPage';

function App() {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const html = window.document.documentElement;
    if (darkMode) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
  }, [darkMode]);

  return (
    // Single top-level container
    <div className="app-container">
      <nav className="app-nav">
        <span className="nav-logo">
          <img
            src={darkMode ? logoWhite : logoBlack}
            alt="AlgoMITra Logo"
            className="logo-img"
          />
          AlgoMITra
        </span>
        <button
          onClick={() => setDarkMode(prev => !prev)}
          className="theme-toggle"
          title="Toggle theme"
        >
          {darkMode ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </nav>

      {/* Main content wrapper for Problem Pages */}
      <div className="content-wrap">
        <Routes>
          <Route path="/" element={<ProblemListPage />} />
          <Route path="/problems/:id" element={<ProblemPage />} />
        </Routes>
      </div>

      {/* Chat Assistant sits outside the main content flow, fixed to the corner */}
      <ChatAssistant darkMode={darkMode} />
    </div>
  );
}

export default App;