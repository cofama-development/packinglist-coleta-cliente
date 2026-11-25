import { createBrowserRouter } from 'react-router-dom'
import AppLayout from '@/components/AppLayout'
import RouteError from '@/components/RouteError'
import Coleta from '@/pages/Coleta'
import Home from '@/pages/Home'
import Login from '@/pages/Login'
import NotFound from '@/pages/NotFound'
import QrCodes from '@/pages/QrCodes'
import { appLoader, coletaLoader, homeLoader, loginLoader, qrCodesLoader } from './loaders'

const router = createBrowserRouter([
  { path: '/login', element: <Login />, loader: loginLoader },
  {
    id: 'app',
    path: '/',
    element: <AppLayout />,
    loader: appLoader,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home />, loader: homeLoader },
      { path: 'packinglists/:id', element: <Coleta />, loader: coletaLoader },
      ...(import.meta.env.DEV
        ? [{ path: 'dev/qrcodes', element: <QrCodes />, loader: qrCodesLoader }]
        : []),
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default router
