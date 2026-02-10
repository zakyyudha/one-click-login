import React from 'react';
import ReactDOM from 'react-dom/client';
import Config from './config';
import '../index.css';

const root = document.getElementById('root');

if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <Config />
    </React.StrictMode>
  );
}
