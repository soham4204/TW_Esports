import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { AppRoutes } from './App';

export function renderRoute(location, initialData = null) {
  global.__R7_INITIAL_DATA__ = initialData;
  try {
    return ReactDOMServer.renderToString(
      <React.StrictMode>
        <StaticRouter location={location}>
          <AppRoutes />
        </StaticRouter>
      </React.StrictMode>
    );
  } finally {
    delete global.__R7_INITIAL_DATA__;
  }
}
