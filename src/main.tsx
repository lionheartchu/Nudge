import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { StudyNotice } from './connect/StudyNotice';
import { study } from './connect/study';
import { startSync } from './connect/sync';
import { isStudyBRoute } from './study-b/entry';
import './styles/tokens.css';
import './styles/web.css';

const root = ReactDOM.createRoot(document.getElementById('root')!);
if (isStudyBRoute()) {
  // Study B is a separate app on its own route, loaded on demand. It never reads Study A's session or uploads.
  const StudyB = lazy(() => import('./study-b/StudyB'));
  root.render(<React.StrictMode><Suspense fallback={null}><StudyB /></Suspense></React.StrictMode>);
} else {
  root.render(
    <React.StrictMode>{study().linkProblem || study().finishing ? <StudyNotice /> : <App />}</React.StrictMode>,
  );
  // Uploads participant sessions to the research team's storage (deployed site only); see connect/sync.ts.
  startSync();
}
