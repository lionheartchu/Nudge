import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { StudyNotice } from './connect/StudyNotice';
import { study } from './connect/study';
import './styles/tokens.css';
import './styles/web.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{study().linkProblem || study().finishing ? <StudyNotice /> : <App />}</React.StrictMode>,
);
