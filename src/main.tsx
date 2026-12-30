import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Account } from './pages/Account';
import { Broken } from './pages/Broken';
import { Better } from './pages/Better';
import { Brands } from './pages/Brands';
import { Browse } from './pages/Browse';
import { Compare } from './pages/Compare';
import { Credits } from './pages/Credits';
import { Flavours } from './pages/Flavours';
import { Guide } from './pages/Guide';
import { Home } from './pages/Home';
import { MapPage } from './pages/Map';
import { NotFound } from './pages/NotFound';
import { QuizPage } from './pages/Quiz';
import { RatePage } from './pages/Rate';
import { ShelfPage } from './pages/Shelf';
import { WhiskyPage } from './pages/WhiskyPage';
import { AppStateProvider } from './state/AppState';
import './styles.css';
import './lib/textSize'; // After the styles, because it measures them.

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <Broken />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/whiskies', element: <Browse /> },
      { path: '/whiskies/:key', element: <WhiskyPage /> },
      { path: '/brands', element: <Brands /> },
      { path: '/better', element: <Better /> },
      { path: '/compare', element: <Compare /> },
      { path: '/map', element: <MapPage /> },
      { path: '/flavours', element: <Flavours /> },
      { path: '/rate', element: <RatePage /> },
      { path: '/shelf', element: <ShelfPage /> },
      { path: '/guide', element: <Guide /> },
      { path: '/quiz', element: <QuizPage /> },
      { path: '/account', element: <Account /> },
      { path: '/credits', element: <Credits /> },
      { path: '*', element: <NotFound /> },
    ],
  },
], { basename: import.meta.env.BASE_URL });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppStateProvider>
      <RouterProvider router={router} />
    </AppStateProvider>
  </StrictMode>,
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
