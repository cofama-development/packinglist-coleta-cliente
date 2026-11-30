import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '@/components/AppLayout'
import RouteError from '@/components/RouteError'
import Splash from '@/components/Splash'
import Home from '@/pages/Home'
import Login from '@/pages/Login'
import NotFound from '@/pages/NotFound'
import { appLoader, coletaLoader, homeLoader, loginLoader, qrCodesLoader } from './loaders'

const router = createBrowserRouter([
  {
    path: '/login',
    element: <Login />,
    loader: loginLoader,
    hydrateFallbackElement: <Splash />,
  },
  {
    id: 'app',
    path: '/',
    element: <AppLayout />,
    loader: appLoader,
    errorElement: <RouteError />,
    hydrateFallbackElement: <Splash />,
    children: [
      { index: true, element: <Home />, loader: homeLoader },
      // Telas pesadas (câmera / geração de QR) só são baixadas quando acessadas.
      // O loader fica fora do lazy para os dados serem buscados em paralelo com o código.
      {
        path: 'packinglists/:id',
        loader: coletaLoader,
        lazy: async () => ({ Component: (await import('@/pages/Coleta')).default }),
      },
      ...(import.meta.env.DEV
        ? [
            {
              path: 'dev/qrcodes',
              loader: qrCodesLoader,
              lazy: async () => ({ Component: (await import('@/pages/QrCodes')).default }),
            },
          ]
        : []),
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default router
