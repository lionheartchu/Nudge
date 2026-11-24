import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/web.css';

// The public Study B release: this build serves only the study, at / and /study-b (the product and Study A are not
// part of it). Any other path gets a plain notice. See docs/study-b-release.md.
const root = ReactDOM.createRoot(document.getElementById('root')!);
if (/^\/(study-b\/?)?$/.test(location.pathname)) {
  const StudyB = lazy(() => import('./study-b/StudyB'));
  root.render(<React.StrictMode><Suspense fallback={null}><StudyB /></Suspense></React.StrictMode>);
} else {
  root.render(<React.StrictMode><main className="study-b"><section className="sb-main"><p className="sb-lede">This page doesn’t exist. <a href="/">Open the study</a></p></section></main></React.StrictMode>);
}
