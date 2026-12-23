import React from 'react';
import { Outlet } from 'react-router-dom';
import {
  Home,
  Info,
  KeyRound,
  LayoutDashboard,
  User,
} from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import GlassySidebar from '../components/layout/GlassySidebar';

const STUDENT_NAV = [
  { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/student/profile', label: 'My Profile', icon: User },
  { to: '/change-password', label: 'Change Password', icon: KeyRound },
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/about', label: 'About', icon: Info },
];

export default function StudentLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <div className="admin-shell">
        <GlassySidebar
          title="Student Portal"
          subtitle="Voter Console"
          items={STUDENT_NAV}
        />
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
      <Footer />
    </div>
  );
}
