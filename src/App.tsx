import { AppProvider, useApp } from './context/AppContext.tsx';
import { Layout } from './components/Layout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { ServicesPage } from './pages/ServicesPage.tsx';
import { ServiceDetailPage } from './pages/ServiceDetailPage.tsx';
import { BookingPage } from './pages/BookingPage.tsx';
import { ConfirmationPage } from './pages/ConfirmationPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';

function AppRoutes() {
  const { currentPath } = useApp();

  if (currentPath === '/' || currentPath === '') {
    return <HomePage />;
  }
  if (currentPath === '/about') {
    return <AboutPage />;
  }
  if (currentPath === '/services') {
    return <ServicesPage />;
  }
  if (currentPath.startsWith('/services/')) {
    const slug = decodeURIComponent(currentPath.slice('/services/'.length));
    return <ServiceDetailPage slug={slug} />;
  }
  if (currentPath === '/book') {
    return <BookingPage />;
  }
  if (currentPath.startsWith('/confirmation/')) {
    const bookingId = decodeURIComponent(currentPath.slice('/confirmation/'.length));
    return <ConfirmationPage bookingId={bookingId} />;
  }
  if (currentPath === '/contact') {
    return <ContactPage />;
  }
  if (currentPath === '/account') {
    return <AccountPage />;
  }
  if (currentPath === '/dashboard') {
    return <CustomerDashboardPage />;
  }
  if (currentPath === '/admin') {
    return <AdminDashboardPage />;
  }

  return <HomePage />;
}

export default function App() {
  return (
    <AppProvider>
      <Layout>
        <AppRoutes />
      </Layout>
    </AppProvider>
  );
}
