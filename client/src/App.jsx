import { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Classes from './pages/Classes';
import ClassDetail from './pages/ClassDetail';
import Trainers from './pages/Trainers';
import TrainerDetail from './pages/TrainerDetail';
import Dashboard from './pages/Dashboard';
import MyBookings from './pages/MyBookings';
import NotFound from './pages/NotFound';
import { PageLoader } from './components/ui';

// Loaded on demand: members never download trainer-studio code, and vice versa.
const Checkout = lazy(() => import('./pages/Checkout'));
const Profile = lazy(() => import('./pages/Profile'));
const DesignSystem = lazy(() => import('./pages/DesignSystem'));
const Welcome = lazy(() => import('./pages/Welcome'));
const TrainerLayout = lazy(() => import('./pages/trainer/TrainerLayout'));
const TrainerOverview = lazy(() => import('./pages/trainer/TrainerOverview'));
const TrainerClasses = lazy(() => import('./pages/trainer/TrainerClasses'));
const TrainerAvailability = lazy(() => import('./pages/trainer/TrainerAvailability'));
const TrainerProfileEdit = lazy(() => import('./pages/trainer/TrainerProfileEdit'));
const TrainerBookings = lazy(() => import('./pages/trainer/TrainerBookings'));
const TrainerReviews = lazy(() => import('./pages/trainer/TrainerReviews'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="classes" element={<Classes />} />
          <Route path="classes/:id" element={<ClassDetail />} />
          <Route path="trainers" element={<Trainers />} />
          <Route path="trainers/:id" element={<TrainerDetail />} />
          <Route path="design-system" element={<DesignSystem />} />

          <Route element={<ProtectedRoute />}>
            <Route path="profile" element={<Profile />} />
          </Route>

          <Route element={<ProtectedRoute role="user" />}>
            <Route path="welcome" element={<Welcome />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="bookings" element={<MyBookings />} />
            <Route path="checkout/:bookingId" element={<Checkout />} />
          </Route>

          <Route element={<ProtectedRoute role="trainer" />}>
            <Route path="trainer" element={<TrainerLayout />}>
              <Route index element={<TrainerOverview />} />
              <Route path="classes" element={<TrainerClasses />} />
              <Route path="availability" element={<TrainerAvailability />} />
              <Route path="profile" element={<TrainerProfileEdit />} />
              <Route path="bookings" element={<TrainerBookings />} />
              <Route path="reviews" element={<TrainerReviews />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
